import { allocations, eligible, sectionLabel, subjectsOf, teacherId } from "./schoolWorkspace"

export function buildChanges({ mode, classes, grade, wings, teachers, subjectId, sourceId, fromId, toId }) {
  const staff = new Map(teachers.map(t => [String(t.id), t]))
  const sourceClass = classes.find(c => c.sections?.some(s => s.id === sourceId))
  const source = sourceClass?.sections.find(s => s.id === sourceId)
  const result = []
  if (mode === "subjects") {
    if (!source) return result
    const shared = grade.same_for_all_sections !== false
    const sections = grade.sections || []
    for (const section of shared ? sections.slice(0,1) : sections) {
      const current = (shared ? sections : [section]).flatMap(s => subjectsOf(grade,s))
      const ids = new Set(current.map(sub => sub.id))
      const additions = subjectsOf(sourceClass,source).filter(sub => !ids.has(sub.id))
      if (!additions.length) continue
      result.push({
        key: section.id, label: shared ? grade.name + " · all " + sections.length + " sections" : sectionLabel(grade,section),
        detail: "Add " + additions.map(s => s.name).join(", "),
        classId: grade.id, sectionId: section.id, subjectIds: [...ids, ...additions.map(s => s.id)],
      })
    }
    return result
  }
  const copies = new Map(source ? allocations(sourceClass,source).map(sub => [sub.id, teacherId(sub)]) : [])
  for (const c of mode === "replace" ? classes : [grade]) {
    for (const section of c.sections || []) {
      if (mode === "copy" && section.id === sourceId) continue
      for (const sub of allocations(c,section)) {
        const old = teacherId(sub)
        if (mode === "assign" && sub.id !== subjectId) continue
        if (mode === "replace" && (!fromId || old !== fromId)) continue
        const next = mode === "copy" ? copies.get(sub.id) : toId
        if (!next || old === next) continue
        const replacement = staff.get(String(next))
        const before = sub.teacher?.name || staff.get(String(old))?.name || (old ? "Current teacher" : "Unassigned")
        result.push({
          key: section.id + "/" + sub.id, sectionId: section.id, subjectId: sub.id, teacherId: next,
          label: sectionLabel(c,section) + " · " + sub.name,
          detail: before + " → " + (replacement?.name || "Unavailable"),
          blocked: !eligible(replacement,c,wings), previous: old ?? null,
        })
      }
    }
  }
  return result
}

export async function applyChanges(service, changes, onProgress) {
  const failures = []
  const warnings = []
  let saved = 0
  for (const change of changes) {
    try {
      const response = change.subjectIds
        ? await service.assignSectionSubjects(change.classId, change.sectionId, change.subjectIds)
        : change.subjectId===null ? await service.assignClassTeacher(change.sectionId, change.teacherId)
        : await service.assignSectionSubjectTeacher(change.sectionId, change.subjectId, change.teacherId)
      saved++
      if (response?.warning?.has_conflict) warnings.push(change.label + " · " + response.warning.details)
    } catch (error) {
      failures.push({ key: change.key, message: change.label + " · " + error.message })
    }
    onProgress(saved + failures.length)
  }
  return { failures, warnings, saved }
}
