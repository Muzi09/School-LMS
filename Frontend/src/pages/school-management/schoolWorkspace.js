import { compactClassSectionName, sectionDisplayName } from "@/lib/sectionNames"

export const teacherId = subject => subject?.teacher_id ?? subject?.teacher?.id
export const sectionLabel = (grade, section) => grade.name + " " + sectionDisplayName(section.name)
export const subjectsOf = (grade, section) => section.subjects ?? grade.subjects ?? []
export const eligible = (teacher, grade, wings) => !!teacher && (!wings.length || teacher.assigned_wing_ids?.includes(grade.wing_id))

// A split parent groups rows. Only its children are assignable.
export function allocations(grade, section) {
  return subjectsOf(grade, section).flatMap(sub => sub.is_split && sub.child_subjects?.length
    ? sub.child_subjects.map(child => ({ ...child, parentName: sub.name }))
    : [sub])
}

export function matrixRows(grade) {
  const rows = new Map()
  for (const section of grade.sections || []) for (const sub of allocations(grade, section)) {
    if (!rows.has(sub.id)) rows.set(sub.id, { ...sub, cells: new Map() })
    rows.get(sub.id).cells.set(section.id, sub)
  }
  return [...rows.values()]
}

export function teacherStats(classes) {
  const stats = new Map()
  function record(id) {
    if (!stats.has(id)) stats.set(id, { sections:new Set(), subjects:new Map(), assignments:0, homerooms:[] })
    return stats.get(id)
  }
  for (const grade of classes) for (const section of grade.sections || []) {
    const owner=section.class_teacher_id ?? section.class_teacher?.id
    if(owner) record(owner).homerooms.push(compactClassSectionName(grade.name,section.name))
    for (const sub of allocations(grade, section)) {
      const id = teacherId(sub)
      if (!id) continue
      const row = record(id)
      row.assignments++
      row.sections.add(section.id)
      row.subjects.set(sub.id, sub.name)
    }
  }
  return stats
}

export function classTeacherOptions(teachers,stats) {
  return teachers.map(t=>{
    const rooms=stats.get(t.id)?.homerooms || []
    return {value:String(t.id),label:t.name,hint:rooms.length?"CT · "+rooms.join(", "):""}
  }).sort((a,b)=>a.label.localeCompare(b.label))
}

export function rankedTeachers(teachers, stats, subjectId, grade=undefined) {
  const local=new Set((grade?.sections||[]).flatMap(section=>allocations(grade,section).filter(s=>s.id===subjectId).map(teacherId)))
  return teachers.map(t => {
    const record = stats.get(t.id)
    const count = record?.sections.size || 0
    const same = !!record?.subjects.has(subjectId)
    return { value: String(t.id), label: t.name, hint:String(record?.assignments ?? 0), same, count }
  }).sort((a,b) => Number(local.has(b.value))-Number(local.has(a.value)) || Number(b.same) - Number(a.same) || a.count - b.count || a.label.localeCompare(b.label))
}

// Keep the server's readiness score separate from additional local setup checks.
export function schoolChecks(classes, teachers, wings, issues = []) {
  const byId = new Map(teachers?.map(t => [t.id, t]))
  const server = new Set(issues)
  const result = new Map()
  for (const grade of classes) {
    const pending = []
    if (!grade.sections?.length) pending.push({ grade, kind: "Sections", label: grade.name })
    for (const section of grade.sections || []) {
      const label = sectionLabel(grade, section)
      if (!(section.class_teacher_id || section.class_teacher) || server.has(label + " needs an active class teacher.")) {
        pending.push({ grade, section, kind: "Class teachers", label })
      }
      const items = allocations(grade, section)
      if (!items.length) pending.push({ grade, section, kind: "Missing subjects", label })
      for (const sub of items) {
        const id = teacherId(sub)
        if (!id || (teachers && !eligible(byId.get(id), grade, wings)) ||
          server.has(label + " " + sub.name + " needs an eligible subject teacher.")) {
          pending.push({ grade, section, sub, kind: "Subject teachers", label: label + " · " + sub.name })
        }
      }
    }
    result.set(grade.id, pending)
  }
  return result
}
