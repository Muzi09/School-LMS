import { useMemo } from "react"
import { compactClassSectionName } from "@/lib/sectionNames"
import { isAcademicSubject } from "../subjectShortName"
import { teacherWeek } from "../sectionSchedule"

export function useTeacherTimetable(allFlattenedSections, eligible_teachers, entries, setups, placements) {
  // Section Map & Section-Subject-to-Teacher Fallback Map
  const { sectionMap, secSubToTeacherMap } = useMemo(() => {
    const sMap = new Map()
    const tMap = new Map()
    for (const sec of allFlattenedSections) {
      sMap.set(String(sec.id), sec)
      for (const stat of sec.subject_stats || []) {
        const tId = stat.teacher_id || stat.teacher?.id
        if (tId) {
          const subId = stat.subject_id || stat.id
          tMap.set(`${sec.id}_${subId}`, String(tId))
        }
      }
    }
    return { sectionMap: sMap, secSubToTeacherMap: tMap }
  }, [allFlattenedSections])

  const teacherAllocationsMap = useMemo(() => {
    const map = new Map() // teacherId -> Array of allocation objects

    for (const t of eligible_teachers) {
      map.set(String(t.id), [])
    }

    // 1. Sourced directly from Manage School (ClassSubject allocations linked in section.subject_stats)
    for (const sec of allFlattenedSections) {
      for (const stat of sec.subject_stats || []) {
        const tId = stat.teacher_id || stat.teacher?.id
        if (tId) {
          const tKey = String(tId)
          if (!map.has(tKey)) map.set(tKey, [])
          const list = map.get(tKey)

          // Avoid duplicate (section_id, subject_id) pairs
          const subId = stat.subject_id || stat.id
          if (!list.some((item) => String(item.section?.id) === String(sec.id) && String(item.subject_id) === String(subId))) {
            const academic = isAcademicSubject(stat)
            list.push({
              section: sec,
              subject_id: subId,
              subject_name: stat.name,
              room_number: stat.room_number,
              subject_code: stat.code,
              category: stat.category || (academic ? "academic" : "non_academic"),
              is_academic: academic,
              assigned: stat.assigned || 0,
              target: stat.target ?? (academic ? 6 : 3),
            })
          }
        }
      }
    }

    // 2. Also incorporate any existing entries where teacher is assigned to a section & subject
    for (const e of entries) {
      const entryTid = String(e.teacher_user_id || e.teacher_id || e.teacher?.id || secSubToTeacherMap.get(`${e.section_id}_${e.subject_id || e.subject?.id}`) || "")
      if (entryTid && e.section && e.subject) {
        const tKey = entryTid
        if (!map.has(tKey)) map.set(tKey, [])
        const list = map.get(tKey)
        const subId = e.subject.id
        const secId = e.section.id

        if (!list.some((item) => String(item.section?.id) === String(secId) && String(item.subject_id) === String(subId))) {
          const secMatch = allFlattenedSections.find((s) => String(s.id) === String(secId)) || {
            ...e.section,
            class_name: e.section.school_class?.name || e.section.class_name || e.class_name || "Class",
          }
          const academic = isAcademicSubject(e.subject)
          list.push({
            section: secMatch,
            subject_id: subId,
            subject_name: e.subject.name,
            room_number: e.room_number,
            subject_code: e.subject.code,
            category: e.subject.category || (academic ? "academic" : "non_academic"),
            is_academic: academic,
            assigned: 1,
            target: academic ? 6 : 3,
          })
        }
      }
    }

    return map
  }, [eligible_teachers, allFlattenedSections, entries, secSubToTeacherMap])

  const { weeks, conflictsCount } = useMemo(() => {
    const byTeacher = new Map()
    const activeOptions = new Map()
    for (const e of entries) {
      if (!e.placement_id) continue
      if (!activeOptions.has(e.placement_id)) activeOptions.set(e.placement_id,new Set())
      activeOptions.get(e.placement_id).add(e.option_id)
    }
    for (const e of entries) {
      const id = String(e.teacher_user_id || e.teacher_id || e.teacher?.id ||
        secSubToTeacherMap.get(e.section_id + "_" + (e.subject_id || e.subject?.id)) || "")
      if (!id) continue
      if (!byTeacher.has(id)) byTeacher.set(id, [])
      const active = activeOptions.get(e.placement_id)?.size || 0
      const expected = placements?.[e.placement_id]?.expected?.length || 0
      const coverage = active < expected ? active + " of " + expected + " options scheduled" : ""
      byTeacher.get(id).push({ ...e, coverage, section: sectionMap.get(String(e.section_id)) || e.section })
    }
    const weeks = new Map()
    let conflictsCount = 0
    for (const t of eligible_teachers) {
      const id = String(t.id)
      const week = teacherWeek(teacherAllocationsMap.get(id) || [], byTeacher.get(id) || [], setups, t.working_shifts)
      weeks.set(id, week)
      conflictsCount += week.conflicts.size + week.review.length
    }
    return { weeks, conflictsCount }
  }, [entries, setups, eligible_teachers, teacherAllocationsMap, sectionMap, secSubToTeacherMap, placements])

  const subjectCounts = useMemo(() => {
    const counts = new Map()
    for (const e of entries) {
      const subject = e.subject_id || e.subject?.id
      const teacher = e.teacher_user_id || e.teacher_id || e.teacher?.id || secSubToTeacherMap.get(e.section_id + "_" + subject)
      const key = [teacher,e.section_id,subject].join("/")
      counts.set(key, (counts.get(key) || 0) + 1)
    }
    return counts
  }, [entries, secSubToTeacherMap])

  const classTeacherSections = useMemo(() => {
    const byTeacher = new Map()
    for (const section of allFlattenedSections) {
      if (!section.class_teacher_id) continue
      const id = String(section.class_teacher_id)
      if (!byTeacher.has(id)) byTeacher.set(id, [])
      byTeacher.get(id).push(section)
    }
    return byTeacher
  }, [allFlattenedSections])

  return { weeks, conflictsCount, teacherAllocationsMap, subjectCounts, classTeacherSections }
}

export function teacherSummary(teacher, {teacherAllocationsMap, subjectCounts, classTeacherSections}) {
  const tId = String(teacher.id)
  // Teacher's subject allocations from Manage School
  const rawAllocations = teacherAllocationsMap.get(tId) || []

  // Compute current assigned counts per allocated subject + section
  const subjectStatsList = rawAllocations.map((alloc) => {
    const secId = String(alloc.section?.id)
    const subId = String(alloc.subject_id)
    // Count periods taught by this teacher in this section for this subject
    const currentAssigned = subjectCounts.get([tId,secId,subId].join("/")) || 0
    const clsName = alloc.section?.school_class?.name || alloc.section?.class_name || "Class"

    return {
      ...alloc,
      assigned: currentAssigned,
      name: alloc.subject_name,
      code: alloc.subject_code,
      classLabel: compactClassSectionName(clsName, alloc.section?.name),
    }
  })

  // Class Teacher resolution
  const ctSections = (teacher.class_teacher_of && teacher.class_teacher_of.length > 0)
    ? teacher.class_teacher_of
    : classTeacherSections.get(tId) || []
  const isClassTeacher = ctSections.length > 0
  const ctLabel = ctSections
    .map((s) => compactClassSectionName(s.class_name, s.section_name || s.name) || s.label)
    .join(", ")
  return { subjectStatsList, ctLabel, isClassTeacher }
}
