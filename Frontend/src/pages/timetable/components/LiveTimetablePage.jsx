import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Clock, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogTitle } from "@/components/ui/dialog"
import { compactClassSectionName } from "@/lib/sectionNames"
import { DAY_ORDER } from "../bellTiming/validators"
import { format12h } from "../bellTiming/timeUtils"
import { interval } from "../lessonTime"
import { dayPeriods, liveBoard, schoolClock } from "../liveBoard"
import { ZoomControls } from "./ZoomDensityControls"

const control = "rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
const dayLabel = day => day[0] + day.slice(1).toLowerCase()

function TeacherList({ title, teachers, limit = Infinity }) {
  return <div className="min-w-0">
    <p className="text-xs font-semibold text-muted-foreground">{title} · {teachers.length}</p>
    <div className="mt-1 flex flex-wrap gap-1">{teachers.slice(0, limit).map(t =>
      <span key={t.id} className="rounded-full border bg-background px-2 py-0.5 text-xs">{t.name}</span>)}</div>
  </div>
}

export function LiveBoardView({ data }) {
  const [now, setNow] = useState(() => new Date())
  const [inspection, setInspection] = useState(null)
  const [zoom, setZoom] = useState(100)
  const area = useRef(null)
  const grid = useRef(null)
  const [fit, setFit] = useState(1)
  useLayoutEffect(() => {
    const container = area.current
    const board = grid.current
    if (!container || !board) return
    const resize = () => {
      const previousZoom = board.style.zoom
      board.style.zoom = "1"
      const height = board.offsetHeight
      board.style.zoom = previousZoom
      if (height) setFit(Math.min(1, Math.max(1, container.clientHeight - 8) / height))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    const content = new MutationObserver(resize)
    content.observe(board, { childList: true, characterData: true, subtree: true })
    return () => {
      observer.disconnect()
      content.disconnect()
    }
  }, [])
  const [search, setSearch] = useState("")
  const [openWing, setOpenWing] = useState(null)
  useEffect(() => {
    let timer
    const tick = () => {
      const date = new Date()
      setNow(date)
      timer = setTimeout(tick, 60000 - date.getTime() % 60000)
    }
    tick()
    return () => clearTimeout(timer)
  }, [])
  const clock = schoolClock(now)
  const setup = data.setups.find(s => s.id === inspection?.setupId)
  const day = setup ? inspection.day : clock.day
  const periods = dayPeriods(setup, day)
  const period = periods.find(p => p.id === inspection?.periodId) || periods[0]
  const wings = liveBoard(data, day, clock.time, setup ? { setupId: setup.id, period } : null)
  const opened = wings.find(w => w.id === openWing)
  const pickSetup = (id, newDay = day) => {
    const options = dayPeriods(data.setups.find(s => s.id === id), newDay)
    const selected = options.find(p => p.start_time <= clock.time && clock.time < p.end_time) || options[0]
    setInspection(id ? { setupId: id, day: newDay, periodId: selected?.id } : null)
  }
  const term = search.trim().toLowerCase()
  const match = (...values) => values.some(v => v?.toLowerCase().includes(term))
  const mode = setup ? "Period inspection" : data.active && data.published ? "Live" : "Preview"
  return <section className="flex min-h-0 flex-1 flex-col gap-2" aria-label="School timetable dashboard">
    {!data.published && <p className="rounded-lg bg-muted px-3 py-2 text-sm">{data.version ? "Publish this timetable again to enable its live dashboard." : "Draft preview. Publish this timetable to enable its live dashboard."}</p>}
    {data.published && !data.active && <p className="text-sm text-muted-foreground">Preview of an inactive published timetable.</p>}
    <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-2">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-sm font-semibold text-primary"><Clock size={15}/>{mode}</span>
      <span className="text-sm font-semibold tabular-nums">{dayLabel(day)} · {setup ? (period ? interval(period) : "No bell periods") : format12h(clock.time)} IST</span>
      <select aria-label="Bell timeline" className={control} value={setup?.id || ""} onChange={e => pickSetup(e.target.value)}>
        <option value="">All bell timings</option>{data.setups.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {setup && <>
        <select aria-label="Inspection day" className={control} value={day} onChange={e => pickSetup(setup.id, e.target.value)}>
          {DAY_ORDER.map(d => <option key={d} value={d}>{dayLabel(d)}</option>)}
        </select>
        <Button variant="outline" size="sm" onPress={() => setInspection(null)}><RotateCcw size={14}/>Snap Live</Button>
      </>}
      <Input type="search" aria-label="Filter sections, lessons or teachers" placeholder="Find section, subject, room or teacher…" value={search} onChange={e => setSearch(e.target.value)} className="w-72 max-w-full sm:ml-auto"/>
      <ZoomControls zoomLevel={zoom} onZoomChange={setZoom}/>
    </div>
    {setup && periods.length > 0 && <div className="flex flex-wrap gap-1" aria-label="Periods">{periods.map(p =>
      <Button key={p.id} variant={period?.id === p.id ? "default" : "outline"} aria-pressed={period?.id === p.id}
        onPress={() => setInspection({ ...inspection, periodId: p.id })}>{p.label || "P" + p.period_number} · {interval(p)}</Button>)}</div>}
    {!wings.length && <p>No wings configured.</p>}
    <div ref={area} className="min-h-0 flex-1 overflow-auto">
    <div ref={grid} style={{
      zoom: fit * zoom / 100,
      gridTemplateColumns: "repeat(" + Math.max(1, wings.length) + ", minmax(0, 1fr))",
      minWidth: wings.length * 152,
    }} className="grid items-stretch gap-1.5">
      {wings.map(w => {
        const local = w.local.filter(t => match(t.name, w.name))
        const shared = w.shared.filter(t => match(t.name, w.name))
        const sections = w.sections.filter(s => match(w.name, compactClassSectionName(s.class_name, s.name), s.status,
          ...s.scheduled.flatMap(l => [l.teacher, l.subject, l.room])))
        return <article key={w.id} className="min-w-0 overflow-hidden rounded-xl border bg-muted/40">
          <header className="flex items-center justify-between gap-1 bg-muted px-2 py-1.5">
            <h2 className="text-sm font-bold">{w.name}</h2><span className="shrink-0 text-xs">{w.sections.length} sections</span>
          </header>
          <div className="space-y-1 bg-card p-1">{sections.map(s =>
            <div key={s.id} className={"grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-1 rounded-lg border bg-background px-1.5 py-1 text-xs " + (s.different ? "text-muted-foreground bg-muted/40" : "")}>
              <strong className="max-w-20 truncate rounded-md bg-primary px-1.5 py-0.5 text-primary-foreground" title={compactClassSectionName(s.class_name, s.name)}>{compactClassSectionName(s.class_name, s.name)}</strong>
              <div className="min-w-0">{s.status ? <span className={s.status === "Unassigned" ? "font-semibold text-amber-700 dark:text-amber-400" : ""}>{s.status}</span>
                : s.scheduled.map((l, i) => <div key={i}><strong>{l.subject || "Lesson"}</strong> · {l.teacher || "Teacher unassigned"}{l.room && <span> · Room {l.room}</span>}</div>)}
                {s.period && <p className="text-[10px] text-muted-foreground">{s.period.label} · {interval(s.period)}</p>}
              </div>
            </div>)}
            {!sections.length && <p className="py-2 text-xs text-muted-foreground">{term ? "No matching sections" : "No sections"}</p>}
          </div>
          <footer className="space-y-2 border-t bg-muted/30 p-2">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-xs">{setup ? "Free for period" : "Free now"} · {local.length + shared.length}</strong>
              {w.inSession && <Button variant="ghost" size="xs" onPress={() => setOpenWing(w.id)}>View all</Button>}
            </div>
            {w.inSession ? <><TeacherList title="Wing teachers" teachers={local} limit={4}/><TeacherList title="Shared teachers" teachers={shared} limit={4}/></>
              : <p className="text-xs text-muted-foreground">No active bell period</p>}
          </footer>
        </article>
      })}
    </div>
    </div>
    {opened && <Dialog isOpen onOpenChange={v => { if (!v) setOpenWing(null) }}><DialogTitle>Free teachers · {opened.name}</DialogTitle>
      <div className="max-h-[65vh] space-y-4 overflow-auto"><TeacherList title="Wing teachers" teachers={opened.local}/><TeacherList title="Shared teachers" teachers={opened.shared}/></div>
    </Dialog>}
  </section>
}
