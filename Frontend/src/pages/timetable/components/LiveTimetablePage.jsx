import { memo, useCallback, useMemo, useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Clock, Maximize, Minimize, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ALL_WEEKDAYS } from "../bellTiming/validators"
import { clock, displayTime } from "../lessonTime"
import { liveBoard, schoolClock } from "../liveBoard"
import { ZoomControls } from "./ZoomDensityControls"
import { Available, Ruler, Sections } from "./LiveSections"
import { useBoardWidth } from "./useBoardWidth"
import { wingLayout, splitGrades, wingTracks, wingStacks } from "./wingLayout"
import "./liveTimetable.css"

const shortDay = d => d.slice(0, 1) + d.slice(1, 3).toLowerCase()
const emptyLayout = { order: [], hidden: [], collapsed: [] }

function readLayout(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null")
    if (Array.isArray(value?.order) && Array.isArray(value?.hidden) && Array.isArray(value?.collapsed)) return value
  } catch { /* Storage may be disabled. */ }
  return emptyLayout
}

function Arrange({ groups, layout, save, toggle, close }) {
  const move = (from, to) => {
    if (from < 0 || to < 0 || from >= groups.length || to >= groups.length) return
    const order = groups.map(g => g.key)
    order.splice(to, 0, ...order.splice(from, 1))
    save({ order })
  }
  return <Dialog isOpen onOpenChange={open => { if (!open) close() }}>
    <DialogTitle>Arrange wings</DialogTitle>
    <p>Drag a row or use the arrows. Hidden wings still count when checking teacher availability.</p>
    <div className="max-h-[55vh] overflow-auto">{groups.map((g, i) =>
      <div key={g.key} className="flex items-center gap-1 border-b py-2" draggable
        onDragStart={e => e.dataTransfer.setData("text/plain", g.key)}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); move(groups.findIndex(x => x.key === e.dataTransfer.getData("text/plain")), i) }}>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{g.name}</span>
        <Button variant="ghost" size="icon" aria-label={"Move up " + g.name} isDisabled={!i} onPress={() => move(i,i-1)}><ArrowUp/></Button>
        <Button variant="ghost" size="icon" aria-label={"Move down " + g.name} isDisabled={i===groups.length-1} onPress={() => move(i,i+1)}><ArrowDown/></Button>
        <Button variant="outline" aria-label={(layout.hidden.includes(g.key) ? "Show " : "Hide ") + g.name} onPress={() => toggle(g.key)}>{layout.hidden.includes(g.key) ? "Show" : "Hide"}</Button>
      </div>)}</div>
    <div className="flex justify-between"><Button variant="ghost" onPress={() => save(emptyLayout)}>Reset layout</Button><Button onPress={close}>Done</Button></div>
  </Dialog>
}

function WingDetailsContent({ rows, span, buckets, openTeacher }) {
  return <>
    <div className="wingLanes">
      {splitGrades(rows, span).map(lane => <Sections key={lane[0].id} rows={lane}/>)}
    </div>
    <Available rows={rows} buckets={buckets} openTeacher={openTeacher}/>
  </>
}

const WingDetails = memo(WingDetailsContent)

function WingBoard({ groups, board, select, openTeacher, wings, focus, setFocus, layout, toggleFold, searching }) {
  const { ref: container, width } = useBoardWidth()
  // Stacking can reparent a panel, removing the button that held focus.
  const restoreFoldFocus=useRef(null)
  useLayoutEffect(()=>{
    const key=restoreFoldFocus.current
    if(key===null) return
    restoreFoldFocus.current=null
    const button=Array.from(container.current.querySelectorAll("button[data-wing-fold]"))
      .find(node=>node.dataset.wingFold===key)
    button?.focus({preventScroll:true})
    button?.scrollIntoView?.({block:"nearest",inline:"nearest"})
  },[layout.collapsed,container])
  const current = groups.find(g => g.key === focus) || groups.find(g => g.rows.some(r => r.period?.teaching)) || groups[0]
  const panels = useMemo(() => wings.flatMap(w => groups.map(g => {
    const rows=g.rows.filter(r=>r.wingId===w.id)
    const key=JSON.stringify([w.key,g.key])
    const collapsed=!searching && layout.collapsed.includes(key)
    const buckets=rows.length && !collapsed ? board.availability(rows) : []
    const rosterLines=buckets.reduce((n,b)=>n+1+Math.min(3,Math.ceil(b.people.length/2)),0)
    return {w,g,rows,key,collapsed,buckets,rosterLines}
  }).filter(c=>c.rows.length)), [wings, groups, board, searching, layout.collapsed])
  const columns=wingStacks(panels,width)
  const { tracks, spans } = wingLayout(columns, width)
  const multiple = groups.length > 1
  return <>
    {groups.length === 1 ? <div className="liveBox wingTimeline singleRuler">
      <strong className="px-2 py-1 self-center" title={current.names}>{current.label}</strong>
      <Ruler group={current} board={board} select={select}/>
    </div> : <Tabs className="liveBox wingTimeline min-w-0 gap-0" selectedKey={current.key} onSelectionChange={setFocus}>
      <TabsList aria-label="Bell timings" className="max-w-full justify-start overflow-x-auto rounded-none">
        {groups.map(g => <TabsTrigger key={g.key} id={g.key} className="min-h-6 flex-none rounded-md px-3 text-[13px]">{g.name}</TabsTrigger>)}
      </TabsList>
      {groups.map(g => <TabsContent key={g.key} id={g.key}><Ruler group={g} board={board} select={select}/></TabsContent>)}
    </Tabs>}
    <div className="wingColumns" ref={container} style={{gridTemplateColumns: wingTracks(columns, tracks, spans, width)}}>
      {columns.map(({stack}, index) => <div key={stack[0].key} className="wingStack" style={{gridColumn:"span "+spans[index]}}>
        {stack.map(({w,g,rows,key,collapsed,buckets})=>{
          const title=w.name+" · "+g.names
          return <article key={key} aria-label={title}
            className={"liveBox wingColumn " + (!multiple ? "" : g===current ? "selectedWing" : "mutedWing")}>
            <header className="wingHeader">
              {!searching && <Button variant="ghost" size="icon-sm" aria-expanded={!collapsed}
                aria-label={(collapsed?"Expand ":"Collapse ")+title} data-wing-fold={key} onPress={event=>{
                  if(event.pointerType==="keyboard") restoreFoldFocus.current=key
                  toggleFold(key)
                }}>
                {collapsed?<ChevronRight/>:<ChevronDown/>}
              </Button>}
              {multiple ? <Button className="wingHeading" variant="ghost" aria-pressed={g===current} onPress={() => setFocus(g.key)}>
                <span>{w.name} ({rows.length})</span><small>{g.label}</small>
              </Button> : <h2 className="wingHeading">{w.name} ({rows.length})</h2>}
            </header>
            {!collapsed && <WingDetails rows={rows} span={spans[index]} buckets={buckets} openTeacher={openTeacher}/>}
          </article>
        })}
      </div>)}
    </div>
  </>
}

export function LiveBoardView({ data, stale = false, scope = "local", initialInspection = null, renderHeader = controls => controls, retry = null }) {
  const [now, setNow] = useState(() => new Date())
  const [inspection, inspect] = useState(initialInspection)
  const [zoom, setZoom] = useState(100)
  const [search, setSearch] = useState("")
  const [focus, setFocus] = useState(null)
  const [arranging, arrange] = useState(false)
  const [teacherId, setTeacherId] = useState(null)
  const root = useRef(null)
  const [full, setFull] = useState(false)
  const storageKey = "live-wings/" + scope + "/" + data.id
  const [layout, setLayout] = useState(() => readLayout(storageKey))
  const save = patch => {
    const next = { ...layout, ...patch }
    setLayout(next)
    try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* Keep the layout in memory. */ }
  }
  const toggle = (field,key) => save({ [field]: layout[field].includes(key) ? layout[field].filter(k => k!==key) : [...layout[field],key] })
  useEffect(() => {
    let timer
    const tick = () => {
      const date = new Date()
      setNow(date)
      timer = setTimeout(tick, 60000 - date.getTime() % 60000)
    }
    const sync = () => setFull(document.fullscreenElement === root.current)
    document.addEventListener("fullscreenchange", sync)
    tick()
    return () => { clearTimeout(timer); document.removeEventListener("fullscreenchange", sync) }
  }, [])
  const current = schoolClock(now)
  const day = inspection?.day || current.day
  const period = inspection?.period
  const time = inspection?.time || current.time
  const board = useMemo(() => liveBoard(data, day, time, period), [data, day, time, period])
  const select = p => inspect({ day, time: clock(p.a), period: p })
  const groups=board.groups
  const wings = useMemo(() => {
    const rank = wing => layout.order.includes(wing.key) ? layout.order.indexOf(wing.key) : Infinity
    return data.wings.filter(w=>w.sections.length).map(w=>({...w,key:String(w.id)})).sort((a,b)=>rank(a)-rank(b))
  }, [data.wings, layout.order])
  const shown = useMemo(() => wings.filter(w=>!layout.hidden.includes(w.key)), [wings, layout.hidden])
  const visible = useMemo(() => {
    const ids = new Set(shown.map(w=>w.id))
    return groups.map(g=>({...g,rows:g.rows.filter(r=>ids.has(r.wingId))})).filter(g=>g.rows.length)
  }, [shown, groups])
  const term = search.trim().toLowerCase()
  const matches = useCallback(value => String(value || "").toLowerCase().includes(term), [term])
  const filtered = useMemo(() => !term ? visible : visible.map(g => ({ ...g, rows: g.rows.filter(r =>
    [r.name,r.wingName,r.status,...r.scheduled.flatMap(l => [l.subject,l.teacher,l.room])].some(matches)) }))
    .filter(g => g.rows.length), [term, visible, matches])
  const free = term ? [...new Map(visible.flatMap(g => board.availability(g.rows).flatMap(b => b.people))
    .filter(t => matches(t.name)).map(t => [t.id,t])).values()] : []
  const mode = stale ? "Last loaded" : inspection || !data.published || !data.active ? "Viewing" : "Live"
  const hidden = wings.length-shown.length
  const teacher = board.teachers.find(t=>t.id===teacherId)
  const openTeacher = useCallback(t=>setTeacherId(t.id), [])
  const viewProps = { board, select, openTeacher }
  return <section ref={root} className="liveBoard flex min-w-0 flex-col gap-2 bg-background" aria-label="School timetable dashboard">
    {!data.published && <p>Unpublished draft. Publish this timetable to enable its live dashboard.</p>}
    {data.published && !data.active && <p>This published timetable is inactive.</p>}
    <div className="liveToolbar">
      {renderHeader(<div className="liveTools livePrimary">
        <div className="liveClock">
          <span className={"liveState " + (mode==="Live"?"running":"viewing")}><Clock size={14}/>{mode}</span>
          <b className="tabular-nums">{shortDay(day)} · {displayTime(board.at)}{period && " – "+displayTime(period.z)} IST</b>
          {inspection && <Button variant="outline" aria-label="Return to live" onPress={() => inspect(null)}><RotateCcw/><span className="returnLabel">Return to live</span><span className="returnShort">Live</span></Button>}
        </div>
        <Input type="search" aria-label="Filter sections, lessons or teachers" placeholder="Class, teacher, subject or room" value={search} onChange={e=>setSearch(e.target.value)}/>
        {document.fullscreenEnabled && <Button variant="ghost" size="icon" aria-label={full?"Exit full screen":"Full screen"}
          onPress={() => full ? document.exitFullscreen() : root.current.requestFullscreen()}>{full?<Minimize/>:<Maximize/>}</Button>}
      </div>)}
    {stale && <div role="alert" className="flex flex-wrap items-center gap-2">Free in saved schedule only. Updates failed.{retry}</div>}
      <div className="liveTools liveDates">
        <div className="flex flex-wrap" role="group" aria-label="Weekday">
          {ALL_WEEKDAYS.map(d => <Button key={d} variant="ghost" aria-pressed={day===d}
            onPress={() => inspect({day:d,time:clock(board.at)})}>{shortDay(d)}</Button>)}
        </div>
        {!!wings.length && <Button variant="ghost" onPress={()=>arrange(true)}>Arrange wings{hidden>0 && " · "+hidden+" hidden"}</Button>}
        <ZoomControls className="liveZoom" minZoom={100} zoomLevel={zoom} onZoomChange={setZoom}/>
      </div>
    </div>
    {term && <p>{filtered.reduce((n,g)=>n+g.rows.length,0)} of {visible.reduce((n,g)=>n+g.rows.length,0)} sections</p>}
    {free.length>0 && <p>Available · {free.map(t=>t.name).join(", ")}</p>}
    <div className="liveContent" style={{zoom:zoom/100}}>
      {!filtered.length ? <p role="status">{!groups.length ? "No classes scheduled for " + shortDay(day) + ". Choose another weekday." :
        !visible.length ? "Scheduled wings hidden. Use Arrange wings to restore them." : "No matching sections"}</p> :
        <WingBoard {...viewProps} groups={filtered} wings={shown} focus={focus} setFocus={setFocus}
          layout={layout} toggleFold={key=>toggle("collapsed",key)} searching={!!term}/>}
    </div>
    {arranging && <Arrange groups={wings} layout={layout} save={save} toggle={key=>toggle("hidden",key)} close={()=>arrange(false)}/>}
    {teacher && <Dialog isOpen onOpenChange={v=>{if(!v)setTeacherId(null)}}>
      <DialogTitle>{teacher.name}</DialogTitle>
      <p>Wings · {teacher.wings.length?data.wings.filter(w=>teacher.wings.includes(w.id)).map(w=>w.name).join(", "):"All wings"}</p>
      <h3 className="font-semibold">{shortDay(day)} · Scheduled lessons</h3>
      <div className="max-h-[50dvh] overflow-auto">
        {teacher.bookings.length ? [...teacher.bookings].sort((a,b)=>a.a-b.a).map((p,i)=>
          <p className="border-t py-2" key={i}>{displayTime(p.a)} – {displayTime(p.z)} · {p.sectionName} · {p.subject || p.title}{p.room && " · "+p.room}</p>
        ) : <p>No scheduled lessons for this day.</p>}
      </div>
    </Dialog>}
  </section>
}
