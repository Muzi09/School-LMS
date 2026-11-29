import { teacherSummary, useTeacherTimetable } from "./useTeacherTimetable"
import { getShortSubjectName } from "../subjectShortName"
import { PrintSheets } from "./PrintSheets"
import "./timetablePrint.css"
import { forwardRef, useMemo } from "react"
import { classLessonRoomLabel, lessonRoomLabel } from "../rooms"
import { cn } from "@/lib/utils"
import { clock, duration, interval, minutes } from "../lessonTime"
import { isTeachingSlot, lessonPeriod, scheduleGroups, setupForSection } from "../sectionSchedule"
import { getSubjectTheme } from "../subjectTheme"
import { formatClassSection } from "../timetableUtils"

function indexBy(items, keyFor) {
  const result = new Map()
  for (const item of items) {
    const key = keyFor(item)
    if (!result.has(key)) result.set(key, [])
    result.get(key).push(item)
  }
  return result
}

function Lesson({ entry, section = null, teacherView, color }) {
  const subject = entry.subjectLabel || entry.subject?.name || "Subject"
  const detail = teacherView ? entry.sectionLabel : entry.teacher?.name || "Unassigned teacher"
  const room = teacherView
    ? (entry.room_number || entry.sectionRooms?.some(item => item.room)) && lessonRoomLabel(entry)
    : classLessonRoomLabel(entry, section)
  return <div className={cn("px-1 py-1 leading-tight", color && getSubjectTheme(subject).cellBg)}>
    <strong>{subject}</strong>
    <div>{detail}</div>
    {room && <div>{room}</div>}
    {teacherView && entry.coverage && <small>{entry.coverage}</small>}
  </div>
}

function PeriodGrid({ periods, days, entriesAt, teacherView = false, color, placements = null, section = null }) {
  return <table className="mb-2 w-full table-fixed border-collapse text-center text-[10px]">
    <thead><tr className="bg-slate-100">
      <th scope="col" className="w-12 border p-1">Day</th>
      {periods.map(p => <th key={p.id} scope="col" className="border p-1">
        {p.label || "P" + p.period_number}<div className="font-normal">{interval(p)}</div>
      </th>)}
    </tr></thead>
    <tbody>{days.map(day => <tr key={day} className="break-inside-avoid">
      <th scope="row" className="border bg-slate-50">{day.slice(0,3)}</th>
      {periods.map(p => {
        const lessons = entriesAt(day,p)
        const expected = placements?.[lessons[0]?.placement_id]?.expected?.filter(r => r.section_ids.includes(section?.id)).length
        return <td key={p.id} className="border align-middle">
          {lessons.length ? lessons.map(e => <Lesson key={e.id} entry={e} section={section} teacherView={teacherView} color={color} />) :
            !isTeachingSlot(p) ? p.label || "Break" : teacherView ? "Free" : "—"}
          {lessons.length < expected && <small>{lessons.length} of {expected} options scheduled</small>}
        </td>
      })}
    </tr>)}</tbody>
  </table>
}

function ReviewLessons({ entries, section = null }) {
  if (!entries.length) return null
  return <div className="mt-2 border-t p-2 text-xs"><strong>Review · Outside the current bell schedule</strong>
    {entries.map(e => {
      const room = section ? classLessonRoomLabel(e, section) : e.room_number && "Room " + e.room_number
      return <div key={e.id}>{e.day_of_week} · {e.period && interval(e.period)} · {formatClassSection(e.section)} · {e.subject?.name}{room && " · " + room}</div>
    })}
  </div>
}

function ClassSchedule({ section, setups, entries, color, placements }) {
  const groups = scheduleGroups(setupForSection(section,setups))
  const slots = indexBy(entries,e => e.day_of_week + "/" + e.period_id)
  return <>
    {groups.map(g => <PeriodGrid key={g.id} periods={g.periods} days={g.days} color={color} placements={placements}
      section={section} entriesAt={(day,p) => slots.get(day + "/" + p.id) || []} />)}
    {!groups.length && <p className="p-2 text-xs">No bell schedule assigned.</p>}
    <ReviewLessons section={section} entries={entries.filter(e => !lessonPeriod(e,groups))} />
  </>
}

function TeacherSchedulePrint({ week, color }) {
  const blocks = []
  for (const day of week.days) {
    const last = blocks.at(-1)
    if (day.periods && last?.periods === day.periods) last.days.push(day)
    else blocks.push({periods:day.periods,days:[day]})
  }
  return <>
    {blocks.map(({periods, days}) => {
      if (periods) {
        const slots = indexBy(days.flatMap(d => d.lessons),e => e.day_of_week + "/" + interval(e.period))
        return <PeriodGrid key={days[0].day} teacherView periods={periods} days={days.map(d => d.day)}
          entriesAt={(day,p) => slots.get(day + "/" + interval(p)) || []} color={color}/>
      }
      const day = days[0]
      const items = [
        ...day.lessons.map(e => ({key:e.id,start:e.period.start_time,range:interval(e.period),label:e.periodLabels + " · " + duration(minutes(e.period.end_time) - minutes(e.period.start_time)),entry:e})),
        ...day.free.map(([a,b],i) => ({key:"F" + i,start:clock(a),range:clock(a) + "–" + clock(b),label:"F" + (i+1) + " · " + duration(b-a) + " free"})),
      ].sort((a,b) => a.start.localeCompare(b.start))
      return <section key={day.day} className="border-t p-2 text-[10px]">
        <strong>{day.day} · {duration(day.teachingMinutes)} teaching</strong>
        {!week.hours.length && <span> · Working hours unavailable</span>}
        <div className="mt-1 flex flex-wrap gap-1">{items.map(item => <div key={item.key} className="break-inside-avoid border p-1">
          <div>{item.range} · {item.label}</div>
          {item.entry && <Lesson entry={item.entry} color={color} teacherView />}
        </div>)}</div>
      </section>
    })}
    {!blocks.length && <p className="p-2 text-xs">No class bell schedule assigned.</p>}
    <ReviewLessons entries={week.review}/>
  </>
}

export const TimetablePrintView = forwardRef(function TimetablePrintView(
  /** @type {{
   * schoolName?: string, timetableTitle?: string, academicYear?: string, printScope?: string,
   * selectedSections?: import('./ClassWiseCell').TimetableSection[], allSections?: import('./ClassWiseCell').TimetableSection[],
   * selectedTeachers?: import('./ClassWiseCell').TimetableTeacher[], allTeachers?: import('./ClassWiseCell').TimetableTeacher[],
   * setups?: import('./ClassWiseCell').TimetableSetup[], entries?: import('./ClassWiseCell').TimetableEntry[],
   * placements?: import('./ClassWiseCard').ClassWiseCardProps['placements'],
   * arrangement?: string, orientation?: string, margin?: number, sideMargin?: number, colorMode?: string,
   * includeHeader?: boolean, onPageCount?: (count: number) => void
   * }} */ {
  schoolName, timetableTitle, academicYear, printScope = "both", selectedSections = [], selectedTeachers = [],
  allSections = selectedSections, allTeachers = selectedTeachers, setups = [], entries = [], placements,
  arrangement = "stacked", orientation = "portrait", margin = 5, sideMargin = 0, colorMode = "bw", includeHeader = true, onPageCount,
}, ref) {
  const sections = useMemo(() => indexBy(entries,e => e.section_id),[entries])
  const teacherData = useTeacherTimetable(allSections, selectedTeachers, entries, setups, placements)
  const color = colorMode === "color"
  const cards = []
  function addCard(key, title, role, assigned, stats, body) {
    cards.push(<article key={key} className="tt-slip">
      <header>
        <strong>{title}</strong>
        {role && <span>{role}</span>}
        <span>{assigned}</span>
        {includeHeader && <small>{[schoolName,timetableTitle,academicYear].filter(Boolean).join(" · ")}</small>}
      </header>
      {!!stats?.length && <div className="tt-allocations">{stats.map((item, i) =>
        <span key={i}>{getShortSubjectName(item.name, item.code)}{item.classLabel && " (" + item.classLabel + ")"} {item.assigned || 0}/{item.target || 0}</span>
      )}</div>}
      {body}
    </article>)
  }
  if (printScope !== "teacherwise") for (const section of selectedSections) {
    const lessons = sections.get(section.id) || []
    const groups = scheduleGroups(setupForSection(section,setups))
    const capacity = groups.reduce((sum,g) => sum + g.days.length * g.periods.filter(isTeachingSlot).length, 0)
    const assigned = new Set(lessons.map(e => e.day_of_week + "/" + e.period_id)).size
    const teacher = section.class_teacher || allTeachers.find(t => t.id === section.class_teacher_id)
    const name = section.class_teacher_name || teacher?.name || [teacher?.first_name,teacher?.last_name].filter(Boolean).join(" ")
    addCard("s"+section.id, <>{formatClassSection(section)}{section.room_number && <span className="font-normal"> · Room {section.room_number}</span>}</>, "Class teacher: " + (name || "Not assigned"),
      "Assigned " + assigned + "/" + capacity, section.subject_stats,
      <ClassSchedule section={section} setups={setups} entries={lessons} color={color} placements={placements}/>)
  }
  if (printScope !== "classwise") for (const teacher of selectedTeachers) {
    const week = teacherData.weeks.get(String(teacher.id))
    const {subjectStatsList, ctLabel} = teacherSummary(teacher, teacherData)
    const assigned = "Assigned " + week.count + (week.capacity !== null ? "/" + week.capacity : "")
    const free = week.days.reduce((sum,d) => sum + d.free.reduce((n,[a,b]) => n+b-a,0),0)
    addCard("t"+teacher.id, teacher.name || [teacher.first_name,teacher.last_name].filter(Boolean).join(" ") || teacher.email,
      ctLabel && "Class teacher of " + ctLabel, assigned + " · " + duration(week.minutes) + " teaching" +
        (week.hours.length ? " · " + duration(free) + " free" : ""), subjectStatsList,
      <TeacherSchedulePrint week={week} color={color}/>)
  }
  return <PrintSheets ref={ref} cards={cards} arrangement={arrangement} orientation={orientation} margin={margin} sideMargin={sideMargin} onPageCount={onPageCount}/>
})
