import { minutes, workingIntervals } from "./lessonTime"
import { periodsOn, scheduleGroups, isTeachingSlot } from "./sectionSchedule"

const schoolTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata", weekday: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
})

export function schoolClock(date) {
  const parts = Object.fromEntries(schoolTime.formatToParts(date).map(p => [p.type, p.value]))
  return { day: parts.weekday.toUpperCase(), time: parts.hour + ":" + parts.minute }
}

export function dayPeriods(setup, day) {
  return periodsOn(scheduleGroups(setup), day)
}

export function liveBoard(data, day, time, focus) {
  const start = focus?.period ? minutes(focus.period.start_time) : minutes(time)
  const end = focus?.period ? minutes(focus.period.end_time) : start + 1
  const bells = new Map(data.setups.map(s => [s.id, dayPeriods(s, day)]))
  const sectionLessons = new Map()
  for (const lesson of data.lessons) {
    if (lesson.day !== day) continue
    if (!sectionLessons.has(lesson.section_id)) sectionLessons.set(lesson.section_id, [])
    sectionLessons.get(lesson.section_id).push(lesson)
  }
  const busy = new Set()
  const wings = data.wings.map(wing => {
    const sections = wing.sections.map(section => {
      const periods = bells.get(section.setup_id) || []
      const overlapping = periods.filter(p => minutes(p.start_time) < end && start < minutes(p.end_time))
      const lessons = sectionLessons.get(section.id) || []
      for (const lesson of lessons) {
        if (overlapping.some(p => p.id === lesson.period_id)) busy.add(lesson.teacher_id)
      }
      const different = Boolean(focus && section.setup_id !== focus.setupId)
      const period = different || (focus && !focus.period) ? null : overlapping[0]
      const scheduled = period ? lessons.filter(l => l.period_id === period.id) : []
      let status = ""
      if (different) status = "Different bell timing"
      else if (!period) status = periods.length ? "Outside bell hours" : "No schedule"
      else if (!isTeachingSlot(period)) status = period.label || period.period_type || "Break"
      else if (!scheduled.length) status = "Unassigned"
      return { ...section, period, scheduled, different, status }
    })
    return { ...wing, sections }
  })
  const available = data.teachers.filter(t => {
    if (busy.has(t.id)) return false
    if (!t.working_shifts?.length) return true
    return workingIntervals(t.working_shifts).some(([from, to]) => from <= start && end <= to)
  })
  return wings.map(wing => {
    const inSession = wing.sections.some(s => s.period)
    const teachers = inSession ? available.filter(t => !t.assigned_wing_ids.length || t.assigned_wing_ids.includes(wing.id)) : []
    return { ...wing, inSession, local: teachers.filter(t => t.assigned_wing_ids.length === 1),
      shared: teachers.filter(t => t.assigned_wing_ids.length !== 1) }
  })
}
