import { allocations, eligible, sectionLabel, teacherId } from "./schoolWorkspace"

export function teacherRecords(classes, teachers) {
  const records = new Map(teachers.map(person=>[person.id,{person,homerooms:[],duties:[],sections:new Set()}]))
  for (const grade of classes) for (const section of grade.sections || []) {
    const owner = section.class_teacher_id ?? section.class_teacher?.id
    records.get(owner)?.homerooms.push({grade,section})
    for (const subject of allocations(grade, section)) {
      const record = records.get(teacherId(subject))
      if (!record) continue
      record.sections.add(section.id)
      record.duties.push({grade,section,subject})
    }
  }
  return [...records.values()]
}

// One published slot counts once even when it includes multiple subject parts.
export function weeklyLoad(slots, id) {
  const lessons = slots.filter(s=>s.lessons.some(l=>l.teacher_id===id))
  const overlaps = []
  for (let i=0;i<lessons.length;i++) for (const other of lessons.slice(i+1)) {
    const slot = lessons[i]
    if (slot.day===other.day && slot.start<other.end && other.start<slot.end && slot.section_id!==other.section_id) {
      overlaps.push(slot.day+" "+slot.start+" · "+slot.section_name+" / "+other.section_name)
    }
  }
  return {lessons,overlaps}
}

export function makeCells(grade, rows, sections) {
  return rows.flatMap((row,y)=>sections.flatMap((section,x)=>{
    const subject = row.cells.get(section.id)
    return subject ? [{key:section.id+"/"+subject.id,x,y,grade,section,subject}] : []
  }))
}

export function rectangle(cells, a, b) {
  return cells.filter(c=>c.x>=Math.min(a.x,b.x) && c.x<=Math.max(a.x,b.x)
    && c.y>=Math.min(a.y,b.y) && c.y<=Math.max(a.y,b.y))
}

const checkSubject=(cell,source)=>source.subject && cell.subject.id!==source.subject ? {mismatch:true} : {}

export function pasteCells(cells, targets, source) {
  if (!source.length || !targets.length) return []
  if (source.length===1) return targets.map(c=>({...c,next:source[0].id,...checkSubject(c,source[0])}))
  const origin = targets[0]
  const result = source.map(s=>{
    const cell = cells.find(c=>c.x===origin.x+s.dx && c.y===origin.y+s.dy)
    return cell && {...cell,next:s.id,...checkSubject(cell,s)}
  })
  if (result.some(c=>!c)) throw new Error("The copied range does not fit here or includes an unavailable destination.")
  if (targets.length>1 && (targets.length!==result.length || result.some(c=>!targets.some(t=>t.key===c.key)))) {
    throw new Error("Choose one starting cell or select a range matching the copied cells.")
  }
  return result
}

export function changesFor(cells, teachers, wings) {
  return cells.flatMap(({section,grade,subject,key,next,mismatch})=>{
    const previous = teacherId(subject) ?? null
    if (previous===next) return []
    const person = teachers.find(t=>t.id===next)
    return [{key,gradeId:grade.id,sectionId:section.id,subjectId:subject.id,teacherId:next,previous,
      label:sectionLabel(grade,section)+" · "+subject.name,
      before:subject.teacher?.name || teachers.find(t=>t.id===previous)?.name || (previous?"Assigned teacher":"Unassigned"),
      after:next===null?"Unassigned":person?.name || "Unknown teacher",
      mismatch:!!mismatch, blocked:next!==null && !eligible(person,grade,wings)}]
  })
}

export function stillValid(changes, config, teachers) {
  return changes.every(change=>{
    const grade=config.classes.find(c=>c.id===change.gradeId)
    const section=grade?.sections.find(s=>s.id===change.sectionId)
    const sub=section && change.subjectId===null ? {teacher_id:section.class_teacher_id ?? section.class_teacher?.id} : section && allocations(grade,section).find(s=>s.id===change.subjectId)
    return !!sub && (teacherId(sub)??null)===change.previous &&
      (change.teacherId===null || eligible(teachers.find(t=>t.id===change.teacherId),grade,config.wings))
  })
}

export function matrixWidths(sections, rows, measure) {
  return sections.map(section=>{
    const widths=rows.map(row=>{
      const item=row.cells.get(section.id)
      if (!item) return 0
      const room=section.room_overrides?.[item.id]
      return Math.max(measure(item.teacher?.name || "Assign teacher") + (room ? measure(room)+32 : 0), row.name ? 0 : measure(item.name))
    })
    const widest = Math.max(measure(section.name),measure(section.class_teacher?.name || ""),...widths)
    return Math.ceil(Math.min(285, Math.max(134,widest+36)))
  })
}
