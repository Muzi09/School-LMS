import { sectionDisplayName } from "@/lib/sectionNames"

export const label = section => sectionDisplayName(section.name)
export const norm = name => name.trim().replace(/\s+/g," ").toLowerCase()
export const toggle = (list,id,value) => value ? [...new Set([...list,id])] : list.filter(k=>k!==id)
export const owners = (draft,id) => Object.values(draft.sections).filter(s=>s.ids.includes(id))
export const references = sub => [sub.id,...sub.parts.map(p=>p.id)]

export function makeDraft(grade,catalog) {
  const subjects={}, sections={}
  for (const s of [...catalog.map(s=>({...s,child_subjects:[]})),...grade.sections.flatMap(sec=>sec.subjects ?? grade.subjects ?? [])]) {
    if(s.parent_id) continue
    const academic=s.is_academic ?? s.category!=="non_academic"
    subjects[s.id]={id:s.id,name:s.name,academic,original_name:s.name,original_academic:academic,
      parts:(s.child_subjects || []).map(({id,name})=>({id,name}))}
  }
  for (const sec of grade.sections) {
    const ids=(sec.subjects ?? grade.subjects ?? []).map(s=>s.id)
    const allowed=new Set(ids.flatMap(id=>references(subjects[id])))
    const counts={}
    for(const [key,value] of Object.entries(sec.lecture_counts || {})){
      if(allowed.has(key)) counts[key]={weekly:String(value.weekly ?? ""),max_daily:String(value.max_daily ?? "")}
    }
    sections[sec.id]={ids,counts,parallel:(sec.parallel_subject_ids||[]).filter(k=>allowed.has(k)),
      room:sec.room_number||"",single:!!sec.single_room,rooms:{...sec.room_overrides},resolved:[]}
  }
  return {subjects,sections,order:Object.keys(subjects),shared:grade.same_for_all_sections!==false}
}

export function unify(draft,source) {
  const rows=Object.values(draft.sections)
  const selected=source?[draft.sections[source]]:rows
  const ids=[...new Set(selected.flatMap(s=>s.ids))]
  const parallel=[...new Set(selected.flatMap(s=>s.parallel.filter(k=>s.ids.some(id=>references(draft.subjects[id]).includes(k)))))]
  const counts=Object.assign({},...selected.map(s=>s.counts).reverse())
  for(const row of rows){
    row.counts=structuredClone(counts)
    row.ids=[...ids]
    row.parallel=[...parallel]
  }
  draft.shared=true
}

export function copyList(draft,from,to,replace) {
  const src=draft.sections[from], dest=draft.sections[to]
  dest.ids=replace?[...src.ids]:[...new Set([...dest.ids,...src.ids])]
}

export function move(draft,id,target) {
  if(id===target) return
  const index=draft.order.indexOf(target)
  draft.order.splice(draft.order.indexOf(id),1)
  draft.order.splice(index,0,id)
}

export function placeSubject(draft,id,academic,target=null) {
  const sub=draft.subjects[id]
  if(!sub || !draft.order.includes(id)) return
  if(sub.academic!==academic){
    if(sub.parts.length) return
    sub.academic=academic
  }
  if(target && draft.subjects[target]?.academic===academic) move(draft,id,target)
}

export function validate(draft) {
  const names=new Set()
  for(const sub of Object.values(draft.subjects)){
    const name=norm(sub.name)
    if(!name) return "Enter a subject name."
    if(names.has(name)) return "A subject with this name already exists."
    names.add(name)
    if(!owners(draft,sub.id).length) continue
    for(const row of owners(draft,sub.id)){
      for(const item of [sub,...sub.parts]){
        const counts=row.counts[item.id]
        if(counts && Object.values(counts).some(v=>v!=="" && (!/^[1-9]\d*$/.test(v) || !Number.isSafeInteger(Number(v)))))
          return item.name+" needs positive whole lecture counts or blank fields."
      }
    }
    const parts=sub.parts.map(p=>norm(p.name))
    if(parts.length===1 || parts.includes("") || new Set(parts).size!==parts.length)
      return sub.name+" needs at least two distinct, named parts or no split."
  }
  return ""
}

export function review(grade,base,draft) {
  const changes=[], impact=[], subjects={}, sections={}
  const shared=draft.shared
  if(shared!==base.shared) changes.push(shared?"Share subjects and Parallel across sections":"Use separate section lists")
  const reordered=draft.order.filter(k=>base.subjects[k]).join()!==base.order.join()
  if(reordered) changes.push("Update the school-wide subject order")
  for(const sub of Object.values(draft.subjects)){
    const old=base.subjects[sub.id]
    const assigned=owners(draft,sub.id).length
    const changed=!old || old.name!==sub.name || old.academic!==sub.academic
    if(!assigned && !changed) continue
    subjects[sub.id]=sub
    if(!old) changes.push("Create "+sub.name)
    else if(changed){
      const category=sub.academic?"Academic":"Non-academic"
      impact.push("School-wide · "+(old.name===sub.name
        ? "Move "+sub.name+" to "+category
        : old.name+" → "+sub.name+" ("+category+")"))
    }
    if(assigned && JSON.stringify(old?.parts||[])!==JSON.stringify(sub.parts)){
      const text=sub.name+" · "+(sub.parts.length?"Split into "+sub.parts.map(p=>p.name).join(", "):"Remove split")+" in all sections with this subject"
      const removed=old?.parts.filter(p=>!sub.parts.some(x=>x.id===p.id && x.name===p.name)) || []
      if(removed.length || (!old?.parts.length && old)) impact.push(text)
      else changes.push(text)
    }
  }
  for(const sec of grade.sections){
    const a=base.sections[sec.id],b=draft.sections[sec.id]
    const prefix="Section "+label(sec)+" · "
    const rooms={}, parallel=[], lecture_counts={}
    if(a.single!==b.single) changes.push(prefix+(b.single?"Use one room":"Allow different rooms"))
    if(a.room!==b.room) changes.push(prefix+"Default room "+(b.room||"cleared"))
    for(const ref of b.resolved) changes.push(prefix+"Resolve room review for "+sec.room_reviews[ref].name)
    for(const id of new Set([...a.ids,...b.ids])){
      const sub=draft.subjects[id]
      if(!b.ids.includes(id)){
        const prev=sec.subjects?.find(s=>s.id===id)
        const teachers=[prev,...(prev?.child_subjects||[])].map(s=>s?.teacher?.name).filter(Boolean)
        impact.push(prefix+"Remove "+sub.name+(teachers.length?" · "+teachers.join(", "):""))
        continue
      }
      if(!a.ids.includes(id)) changes.push(prefix+"Add "+sub.name)
      for(const item of [sub,...sub.parts]){
        const key=item.id
        const {weekly="",max_daily=""}=b.counts[key] || {}
        if(weekly || max_daily) lecture_counts[key]={weekly:weekly?Number(weekly):null,max_daily:max_daily?Number(max_daily):null}
        if(weekly!==(a.counts[key]?.weekly || "") || max_daily!==(a.counts[key]?.max_daily || ""))
          changes.push(prefix+item.name+" · Lectures/week "+(weekly || "unset")+" · Max/day "+(max_daily || "unset"))
        if(b.parallel.includes(key)) parallel.push(key)
        if(a.parallel.includes(key)!==b.parallel.includes(key)) changes.push(prefix+item.name+" · Parallel "+(b.parallel.includes(key)?"on":"off"))
        if(!b.single && (b.rooms[key]||"")!==(a.rooms[key]||"")){
          rooms[key]=b.rooms[key]?.trim() || null
          changes.push(prefix+item.name+" · Room "+(rooms[key]||"default"))
        }
      }
    }
    sections[sec.id]={ids:b.ids,single:b.single,resolved:b.resolved,lecture_counts,parallel,rooms,room:b.room.trim()||null}
  }
  return {impact,changes,count:impact.length+changes.length,
    payload:{base:grade,shared,subjects,sections,...(reordered?{order:draft.order,original_order:base.order}:{})}}
}
