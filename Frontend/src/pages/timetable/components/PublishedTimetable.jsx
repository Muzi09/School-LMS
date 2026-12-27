import { useEffect, useMemo, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { VirtualizedTimetableBlock } from "./VirtualizedTimetableBlock"
import { TimetableTitle } from "./PerspectiveSelector"
import api from "@/api/client"
import { Button } from "@/components/ui/button"
import { hasPermission, Permission } from "@/lib/permissions"
import { format12h } from "../bellTiming/timeUtils"
import { schoolClock } from "../liveBoard"
import { LiveBoardView } from "./LiveTimetablePage"
import { ClassWiseGridView } from "./ClassWiseGridView"
import { TeacherWiseGridView } from "./TeacherWiseGridView"
import { PrintTimetableModal } from "./PrintTimetableModal"
import { ExportTimetableModal } from "./ExportTimetableModal"

function LessonList({ slots, teacherId = null }) {
  if (teacherId || slots.length <= 30) return <LessonRows slots={slots} teacherId={teacherId}/>
  return Array.from({length: Math.ceil(slots.length / 30)}, (_, index) => {
    const rows = slots.slice(index * 30, (index + 1) * 30)
    return <VirtualizedTimetableBlock key={index} eager={index === 0} estimatedHeight={rows.length * 60}>
      <LessonRows slots={rows} teacherId={teacherId}/>
    </VirtualizedTimetableBlock>
  })
}

function LessonRows({ slots, teacherId }) {
  return <ul className="divide-y rounded-xl border bg-card">
    {slots.map(slot => <li className="p-3" key={[slot.section_id, slot.day, slot.period_id].join("/")}>
      <strong>{slot.day} · {format12h(slot.start)} – {format12h(slot.end)}</strong> · {slot.section_name}
      {slot.lessons.length ? slot.lessons.filter(l => !teacherId || l.teacher_id === teacherId).map((l, i) =>
        <p key={i}>{[l.subject, l.teacher || "Teacher needed", l.room].filter(Boolean).join(" · ")}</p>
      ) : <p>{slot.kind === "CLASS" ? "Unassigned" : slot.label}</p>}
    </li>)}
  </ul>
}

export function PublishedTimetable({ params, setParams, user, initialInspection = null }) {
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
  const day = schoolClock(now).day
  const today = useMemo(() => mode === "today" ? (data?.slots || []).filter(s =>
    s.day === day && s.lessons.some(l => l.teacher_id === user.id)) : [], [mode, data?.slots, day, user.id])
  const useGrid = grid?.wings?.length && !data.wings.some(w => w.id === "ungrouped")
  const filteredSlots = useMemo(() => {
    if (useGrid || mode === "today" || mode === "live-dashboard") return []
    const term = filter.trim().toLowerCase()
    return (data?.slots || []).filter(s => (!selectedWing || s.wing_id === selectedWing) &&
      (!term || [s.section_name, ...s.lessons.map(l => [l.subject, l.teacher].join(" "))].join(" ").toLowerCase().includes(term)))
  }, [data?.slots, selectedWing, filter, mode, useGrid])
  const byTeacher = useMemo(() => {
    const index = new Map()
    if (mode === "teacher-wise") for (const slot of filteredSlots) {
      for (const id of new Set(slot.lessons.map(l => l.teacher_id))) {
        if (!index.has(id)) index.set(id, [])
        index.get(id).push(slot)
      }
    }
    return index
  }, [filteredSlots, mode])
  const sections = output && grid?.wings.flatMap(w => w.classes.flatMap(c => c.sections.map(s => ({ ...s, wing_id: w.id, class_id: c.id, class_name: c.name })))) || []
  const gridProps = { timetableData: grid, selectedWingId: selectedWing || "ALL", onRetry: query.refetch, searchQuery: filter }
  const outputs = grid && { timetable: grid.timetable, wings: grid.wings, sections, teachers: grid.eligible_teachers, onClose: () => setOutput("") }
  const canExport = grid && hasPermission(user, Permission.EXPORT_TIMETABLE)
  const live = mode === "live-dashboard" && params.get("mode") !== "draft"
  const canManage = hasPermission(user, Permission.MANAGE_TIMETABLE)
  const renderHeader = controls => (
    <TimetableTitle mode={mode} canManage={canManage} onChange={next => {
      setFilter("")
      setTeacherId("")
      setWing("")
      setParams(next)
    }}>
      {controls}
    </TimetableTitle>
  )
  const retry = query.isError && <Button variant="outline" size="sm" isDisabled={query.isFetching}
    onPress={()=>query.refetch()}>{query.isFetching?"Retrying…":"Retry"}</Button>
  return <div className={live ? "livePublished" : "min-w-0 space-y-3"}>
    {(!live || !data?.published) && renderHeader(null)}
    {query.isError && data?.published && !live && <p role="alert">Updates failed. Showing the last loaded timetable. {retry}</p>}
    {query.isLoading ? <p role="status">Loading published timetable…</p> : query.isError && !data?.published ? <p role="alert">Could not load the published timetable. {retry}</p>
      : !data?.published ? <p>No timetable has been published yet.</p> : <>
      {mode === "live-dashboard" ? <>
        <LiveBoardView key={[user.school_id, user.id, data.id, data.version].join("/")}
          scope={user.school_id + "/" + user.id} data={data} stale={query.isError}
          renderHeader={renderHeader} retry={retry} initialInspection={initialInspection}/>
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
            {data.teachers.filter(t => !teacherId || teacherId === t.id).map((t, index) =>
              <VirtualizedTimetableBlock key={t.id} eager={index === 0} estimatedHeight={32 + (byTeacher.get(t.id)?.length || 0) * 60}>
              <section><h2 className="font-semibold">{t.name}</h2><LessonList teacherId={t.id}
                slots={byTeacher.get(t.id) || []}/></section></VirtualizedTimetableBlock>)}
          </> : <LessonList slots={filteredSlots}/>}
      </>}
      {canExport && output === "print" && <PrintTimetableModal {...outputs} isOpen schoolName={user.school_name} setups={grid.setups} entries={grid.entries} placements={grid.lecture_plan?.placements}/>}
      {canExport && output === "export" && <ExportTimetableModal {...outputs} publishedVersion={data.version} isOpen conflictsCount={0}/>}
    </>}
  </div>
}
