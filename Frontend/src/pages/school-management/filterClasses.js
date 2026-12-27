import { sectionDisplayName } from "@/lib/sectionNames"

export function filterClasses(classes, search) {
  const term = search.trim().toLowerCase()
  const matches = value => String(value ?? "").toLowerCase().includes(term)
  if (!term) return classes
  return classes.filter(c => matches(c.name) || c.sections?.some(s => {
    const section = sectionDisplayName(s.name)
    if ([section, c.name + " " + section, s.room_number, s.class_teacher?.name].some(matches)) return true
    return (s.subjects || c.subjects || []).some(subject =>
      [subject, ...(subject.child_subjects || [])].some(sub =>
        [sub.name, sub.teacher?.name, s.room_overrides?.[sub.id]].some(matches)))
  }))
}
