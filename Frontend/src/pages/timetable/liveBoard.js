import { compactClassSectionName } from "@/lib/sectionNames"
import { clock, minutes, workingIntervals } from "./lessonTime"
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

// Only the shared span must match. Breaks, names and numbering are local to a setup.
function compatible(left, right) {
  const start = Math.max(left[0].a, right[0].a)
  const end = Math.min(left.at(-1).z, right.at(-1).z)
  const keys = list => list.filter(p => p.a < end && p.z > start).map(p => p.a + "-" + p.z).join("/")
  return start < end && !!keys(left) && keys(left) === keys(right)
}

function groupSchedules(setups) {
  const groups = []
  for (const setup of setups) {
    if (!setup.rows.length || !setup.periods.some(p => p.teaching)) continue
    let group = groups.find(g => g.members.every(m => compatible(setup.periods, m.periods)))
    if (!group) {
      group = { members: [], rows: [] }
      groups.push(group)
    }
    group.members.push(setup)
    group.rows.push(...setup.rows)
  }
  return groups.map(({ members, rows }) => {
    const slots = new Map()
    for (const m of members) for (const p of m.periods) {
      if (!slots.has(p.a)) slots.set(p.a, { a: p.a, z: p.z, labels: new Set(), notes: [] })
      const slot = slots.get(p.a)
      slot.labels.add(p.title)
      slot.notes.push(m.name + " · " + p.title)
    }
    const periods = [...slots.values()].sort((p, q) => p.a - q.a).map(p => ({
      ...p, title: [...p.labels].join(" / "), description: p.notes.join(", "),
    }))
    const key = members.map(m => m.id).sort().join("|")
    const name = members[0].name
    return { key, name, label: name + (members.length > 1 ? " +" + (members.length - 1) : ""),
      names: members.map(m => m.name).join(", "), periods, rows: rows.sort((x, y) => x.order - y.order) }
  })
}

export function liveBoard(data, day, time, selected = null) {
  const at = selected?.a ?? minutes(time)
  const setups = data.setups.map(setup => ({
    ...setup, rows: [], periods: dayPeriods(setup, day).map(p => ({
      ...p, a: minutes(p.start_time), z: minutes(p.end_time), teaching: isTeachingSlot(p),
      title: p.label || (isTeachingSlot(p) ? "P" + p.period_number : p.period_type || "Break"),
    })).filter(p => p.a < p.z),
  }))
  const entries = new Map()
  for (const l of data.lessons) {
    if (l.day !== day) continue
    if (!entries.has(l.section_id)) entries.set(l.section_id, [])
    entries.get(l.section_id).push(l)
  }
  // Index all bookings before filtering, hiding, or splitting any wing.
  const bookings = new Map()
  let order = 0
  for (const wing of data.wings) for (const section of wing.sections) {
    const setup = setups.find(s => s.id === section.setup_id) ||
      setups.find(s => s.assigned_section_ids?.includes(section.id))
    if (!setup?.periods.length) continue
    const lessons = entries.get(section.id) || []
    for (const lesson of lessons) {
      const p = setup.periods.find(item => item.id === lesson.period_id)
      if (!p || lesson.teacher_id == null) continue
      if (!bookings.has(lesson.teacher_id)) bookings.set(lesson.teacher_id, [])
      bookings.get(lesson.teacher_id).push(p)
    }
    const period = setup.periods.find(p => p.a <= at && at < p.z)
    const next = setup.periods.find(p => p.a > at && p.teaching)
    const slot = period || next
    const scheduled = slot?.teaching ? lessons.filter(l => l.period_id === slot.id) : []
    const status = !period ? (next ? "Starts at " + clock(next.a) : "Finished at " + clock(setup.periods.at(-1).z))
      : !period.teaching ? period.title : !scheduled.length ? "Unassigned" : ""
    setup.rows.push({ ...section, order: order++, wingId: wing.id, wingName: wing.name, period,
      name: compactClassSectionName(section.class_name, section.name), next, scheduled, status })
  }
  const teachers = [...new Map(data.teachers.map(t => [t.id, t])).values()].map(t => ({
    ...t, wings: [...new Set(t.assigned_wing_ids || [])], shifts: workingIntervals(t.working_shifts || []),
    bookings: bookings.get(t.id) || [],
  }))
  function availability(rows) {
    const active = rows.filter(r => r.period)
    if (!active.length) return []
    const teaching = active.filter(r => r.period.teaching)
    const relevant = teaching.length ? teaching : active
    const end = selected?.z ?? relevant[0].period.z
    const buckets = new Map(relevant.map(r => [r.wingId, { id: r.wingId, label: r.wingName, people: [] }]))
    const shared = { id: "shared", label: "Shared", people: [] }
    for (const t of teachers) {
      if (t.wings.length && !t.wings.some(w => buckets.has(w))) continue
      if (t.working_shifts?.length && !t.shifts.some(([a, z]) => a <= at && z >= end)) continue
      if (t.bookings.some(p => p.a < end && p.z > at)) continue
      const bucket = t.wings.length === 1 ? buckets.get(t.wings[0]) : shared
      bucket.people.push(t)
    }
    return [...buckets.values(), shared].filter(b => b.people.length)
  }
  return { groups: groupSchedules(setups), at, availability }
}
