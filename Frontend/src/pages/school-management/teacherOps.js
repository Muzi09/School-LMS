import { allocations, eligible, sectionLabel, teacherId } from "./schoolWorkspace"

export function duties(classes,includeOwners=false) {
  return classes.flatMap(grade=>grade.sections.flatMap(section=>{
    const subjects=allocations(grade,section)
    if(includeOwners) subjects.push({id:null,name:"Class teacher",teacher_id:section.class_teacher_id,teacher:section.class_teacher})
    return subjects.map(subject=>({grade,section,subject,key:section.id+"/"+subject.id}))
  }))
}

export function reverseChanges(batch) {
  return batch.map(c=>({...c,teacherId:c.previous,previous:c.teacherId,before:c.after,after:c.before,mismatch:false,newSubject:false}))
}

// Each stack stores the next operation to apply. Retain failed cells for retry.
export function recordChange(history,saved,action) {
  if(!saved.length) return history
  if(!action) return {undo:[...history.undo.slice(-29),reverseChanges(saved)],redo:[]}
  const other=action==="undo"?"redo":"undo"
  const remaining=history[action].at(-1).filter(c=>!saved.some(s=>s.key===c.key))
  return {[action]:[...history[action].slice(0,-1),...(remaining.length?[remaining]:[])],
    [other]:[...history[other],reverseChanges(saved)]}
}

export function suggestions(teachers,cells,wings,stats) {
  const local=new Set()
  const subjects=new Set(cells.map(c=>c.subject.id))
  for(const grade of new Set(cells.map(c=>c.grade))) {
    for(const {subject} of duties([grade])) if(subjects.has(subject.id)) local.add(teacherId(subject))
  }
  return teachers.filter(t=>cells.every(c=>eligible(t,c.grade,wings))).map(t=>{
    const record=stats?.get(t.id)
    const rank=local.has(t.id)?2:[...subjects].some(id=>record?.subjects.has(id))?1:0
    return {...t,rank,assignments:record?.assignments ?? 0}
  }).sort((a,b)=>b.rank-a.rank || a.name.localeCompare(b.name))
}

export function periodCounts(slots) {
  if(!slots) return null
  const counts=new Map()
  for(const slot of slots) for(const id of new Set(slot.lessons.map(l=>l.teacher_id))) {
    if(id) counts.set(id,(counts.get(id)||0)+1)
  }
  return counts
}

// Older publications carry only a subject name. Never guess between duplicate names.
export function linkLessons(slots,classes) {
  if(!slots) return null
  const names=new Map()
  const nameKey=(id,name)=>id+"/"+name?.trim().toLowerCase()
  for(const {section,subject} of duties(classes)) {
    const key=nameKey(section.id,subject.name)
    names.set(key,names.has(key)?null:subject.id)
  }
  return slots.map(slot=>({...slot,lessons:slot.lessons.map(lesson=>lesson.subject_id?lesson:{
    ...lesson,subject_id:names.get(nameKey(slot.section_id,lesson.subject))
  })}))
}

export function conflicts(slots,changes) {
  const edits=new Map(changes.filter(c=>c.subjectId!=null).map(c=>[c.sectionId+"/"+c.subjectId,c]))
  const warnings=new Set()
  const byTeacher=new Map()
  for(const slot of slots||[]) for(const lesson of slot.lessons) {
    const edit=edits.get(slot.section_id+"/"+lesson.subject_id)
    const teacher=edit?edit.teacherId:lesson.teacher_id
    if(!teacher) continue
    const key=teacher+"/"+slot.day
    const list=byTeacher.get(key)||[]
    for(const other of list) {
      const change=edit||other.edit
      if(change && other.slot.section_id!==slot.section_id && other.slot.start<slot.end && slot.start<other.slot.end)
        warnings.add(change.after+" · "+slot.day+" "+(slot.start>other.slot.start?slot.start:other.slot.start)+" · "+other.slot.section_name+" / "+slot.section_name)
    }
    list.push({slot,edit})
    byTeacher.set(key,list)
  }
  return [...warnings]
}

export const dutyLabel=c=>sectionLabel(c.grade,c.section)+" · "+c.subject.name
