import { compactClassSectionName } from "@/lib/sectionNames"
import { teacherId, eligible } from "./schoolWorkspace"
import { duties } from "./teacherOps"

export const sectionName=({grade,section})=>compactClassSectionName(grade.name,section.name)
export const wingNames=(teacher,wings)=>wings.filter(w=>teacher.assigned_wing_ids?.includes(w.id)).map(w=>w.name)
export const subjectName=s=>s.parentName ? s.parentName+" · "+s.name : s.name

export function dutyGroups(cells) {
  const groups=new Map()
  for(const c of cells) {
    if(!groups.has(c.subject.id)) groups.set(c.subject.id,[])
    groups.get(c.subject.id).push(c)
  }
  return groups
}

export function teacherWorkspace(classes,person,wings) {
  const eligibleClasses=classes.filter(g=>eligible(person,g,wings))
  const candidates=duties(eligibleClasses,true)
  const current=duties(classes,true).filter(c=>teacherId(c.subject)===person.id)
  const order=new Intl.Collator(undefined,{numeric:true,sensitivity:"base"})
  const compare=(a,b)=>order.compare(a.grade.name,b.grade.name)||order.compare(a.section.name,b.section.name)
  return {available:dutyGroups(candidates.sort(compare)),current:current.sort(compare)}
}

export function reviewReason(change,slots) {
  if(change.subjectId!==null) {
    if(!slots) return "Published timetable impact could not be verified."
    const lessons=slots.filter(s=>s.section_id===change.sectionId).flatMap(s=>s.lessons)
    const count=lessons.filter(l=>l.subject_id===change.subjectId).length
    if(count) return count+" linked published "+(count===1?"lesson":"lessons")+". Check the timetable before applying."
    if(lessons.some(l=>!l.subject_id)) return "Some published lessons could not be matched to a subject."
  }
  return ""
}
