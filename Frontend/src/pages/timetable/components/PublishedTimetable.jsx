import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import api from "@/api/client"
import { Button } from "@/components/ui/button"
import { hasPermission, Permission } from "@/lib/permissions"
import { schoolClock } from "../liveBoard"
import { LiveBoardView } from "./LiveTimetablePage"
import { ClassWiseGridView } from "./ClassWiseGridView"
import { TeacherWiseGridView } from "./TeacherWiseGridView"
import { PrintTimetableModal } from "./PrintTimetableModal"
import { ExportTimetableModal } from "./ExportTimetableModal"

const modes = [
  ["live-dashboard", "Live"], ["class-wise", "Class-wise"],
  ["teacher-wise", "Teacher-wise"], ["today", "Today's Schedule"],
]

function LessonList({ slots, teacherId = null }) {
  return <ul className="divide-y rounded-xl border bg-card">
    {slots.map(slot => <li className="p-3" key={[slot.section_id, slot.day, slot.period_id].join("/")}>
      <strong>{slot.day} · {slot.start}–{slot.end}</strong> · {slot.section_name}
      {slot.lessons.length ? slot.lessons.filter(l => !teacherId || l.teacher_id === teacherId).map((l, i) =>
        <p key={i}>{[l.subject, l.teacher || "Teacher needed", l.room].filter(Boolean).join(" · ")}</p>
      ) : <p>{slot.kind === "CLASS" ? "Unassigned" : slot.label}</p>}
    </li>)}
  </ul>
}

export function PublishedTimetable({ params, setParams, user }) {
  const mode = params.get("perspective") || "class-wise"
  const [wing, setWing] = useState("")
  const [filter, setFilter] = useState("")
  const [teacherId, setTeacherId] = useState("")
  const [output, setOutput] = useState("")
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const query = useQuery({ queryKey: ["timetable", "published", user.school_id],
    queryFn: () => api.get("/timetable/published"), refetchInterval: 30000, refetchOnMount: "always" })
  const data = query.data
  const grid = data?.grid
  const selectedWing = data?.wings?.some(w => w.id === wing) ? wing : ""
  const slots = (data?.slots || []).filter(s => !selectedWing || s.wing_id === selectedWing)
  const day = schoolClock(now).day
  const today = (data?.slots || []).filter(s => s.day === day && s.lessons.some(l => l.teacher_id === user.id))
  const useGrid = grid?.wings?.length && !data.wings.some(w => w.id === "ungrouped")
  const filteredSlots = slots.filter(s => [s.section_name, ...s.lessons.map(l => [l.subject, l.teacher].join(" "))].join(" ").toLowerCase().includes(filter.trim().toLowerCase()))
  const sections = grid?.wings.flatMap(w => w.classes.flatMap(c => c.sections.map(s => ({ ...s, wing_id: w.id, class_id: c.id, class_name: c.name })))) || []
  const gridProps = { timetableData: grid, selectedWingId: selectedWing || "ALL", onRetry: query.refetch, searchQuery: filter }
  const outputs = grid && { timetable: grid.timetable, wings: grid.wings, sections, teachers: grid.eligible_teachers, onClose: () => setOutput("") }
  const canExport = grid && hasPermission(user, Permission.EXPORT_TIMETABLE)
  return <main className="flex min-w-0 flex-col gap-3">
    <header className="flex flex-wrap items-center gap-2">
      <h1 className="mr-auto text-xl font-semibold">Published timetable</h1>
      {data?.published && <span>Version {data.version}</span>}
      <Button variant="outline" onPress={() => query.refetch()}>Refresh</Button>
      {hasPermission(user, Permission.MANAGE_TIMETABLE) && <Button onPress={() => setParams({ mode: "draft", perspective: "class-wise" })}>Edit draft</Button>}
    </header>
    <nav aria-label="Timetable views" className="flex flex-wrap gap-2">{modes.map(([id, label]) =>
      <Button key={id} variant={mode === id ? "secondary" : "outline"} aria-pressed={mode === id}
        onPress={() => setParams({ perspective: id })}>{label}</Button>)}</nav>
    {query.isError && data?.published && <p role="alert">Refresh failed. Showing the last loaded timetable. Availability may have changed. Select Refresh to retry.</p>}
    {query.isLoading ? <p role="status">Loading published timetable…</p> : query.isError && !data?.published ? <p role="alert">Could not load the published timetable. Use Refresh to try again.</p>
      : !data?.published ? <p>No timetable has been published yet.</p> : <>
      {mode === "live-dashboard" ? <>
        {today.length > 0 && <details><summary className="cursor-pointer font-semibold">Today's Schedule ({today.length})</summary><LessonList slots={today} teacherId={user.id}/></details>}
        <LiveBoardView key={[user.school_id, user.id, data.id, data.version].join("/")}
          scope={user.school_id + "/" + user.id} data={data} stale={query.isError}/>
      </> : mode === "today" ? (today.length ? <LessonList slots={today} teacherId={user.id}/> : <p>You have no classes today.</p>) : <>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Wing" value={selectedWing} onChange={e => setWing(e.target.value)}>
            <option value="">All wings</option>{data.wings.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          <input type="search" aria-label="Search timetable" placeholder="Search timetable" value={filter} onChange={e => setFilter(e.target.value)} />
          {canExport && <><Button variant="outline" onPress={() => setOutput("print")}>Print</Button>
            <Button variant="outline" onPress={() => setOutput("export")}>Export</Button></>}
        </div>
        {useGrid ? (mode === "teacher-wise" ? <TeacherWiseGridView {...gridProps}/> : <ClassWiseGridView {...gridProps}/>) :
          mode === "teacher-wise" ? <>
            <select aria-label="Teacher" value={teacherId} onChange={e => setTeacherId(e.target.value)}>
              <option value="">All teachers</option>{data.teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            {data.teachers.filter(t => !teacherId || teacherId === t.id).map(t =>
              <section key={t.id}><h2 className="font-semibold">{t.name}</h2><LessonList teacherId={t.id}
                slots={filteredSlots.filter(slot => slot.lessons.some(l => l.teacher_id === t.id))}/></section>)}
          </> : <LessonList slots={filteredSlots}/>}
      </>}
      {canExport && output === "print" && <PrintTimetableModal {...outputs} isOpen schoolName={user.school_name} setups={grid.setups} entries={grid.entries} placements={grid.lecture_plan?.placements}/>}
      {canExport && output === "export" && <ExportTimetableModal {...outputs} publishedVersion={data.version} isOpen conflictsCount={0}/>}
    </>}
  </main>
}
