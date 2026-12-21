import { useEffect, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Clock, EyeOff, Maximize, Minimize, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogTitle } from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ALL_WEEKDAYS } from "../bellTiming/validators"
import { clock } from "../lessonTime"
import { liveBoard, schoolClock } from "../liveBoard"
import { ZoomControls } from "./ZoomDensityControls"
import { Available, Ruler, Sections } from "./LiveSections"
import "./liveTimetable.css"

const shortDay = d => d.slice(0, 1) + d.slice(1, 3).toLowerCase()
const emptyLayout = { order: [], hidden: [], vertical: false }

function readLayout(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "null")
    if (Array.isArray(value?.order) && Array.isArray(value?.hidden)) return value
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
    <DialogTitle>Arrange cards</DialogTitle>
    <p>Drag a row or use the arrows. Hiding cards does not change availability.</p>
    <div className="max-h-[55vh] overflow-auto">{groups.map((g, i) =>
      <div key={g.key} className="flex items-center gap-1 border-b py-2" draggable
        onDragStart={e => e.dataTransfer.setData("text/plain", g.key)}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); move(groups.findIndex(x => x.key === e.dataTransfer.getData("text/plain")), i) }}>
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{g.names}</span>
        <Button variant="ghost" size="icon" aria-label={"Move up " + g.name} isDisabled={!i} onPress={() => move(i,i-1)}><ArrowUp/></Button>
        <Button variant="ghost" size="icon" aria-label={"Move down " + g.name} isDisabled={i===groups.length-1} onPress={() => move(i,i+1)}><ArrowDown/></Button>
        <Button variant="outline" onPress={() => toggle(g.key)}>{layout.hidden.includes(g.key) ? "Show" : "Hide"}</Button>
      </div>)}</div>
    <div className="flex justify-between"><Button variant="ghost" onPress={() => save({ order: [], hidden: [] })}>Reset layout</Button><Button onPress={close}>Done</Button></div>
  </Dialog>
}

function BellCard({ group, board, select, hide, openTeacher, searching }) {
  const [folded, fold] = useState(null)
  const rows = group.rows
  const finished = rows.every(r => !r.period && !r.next)
  const opened = searching || !(folded ?? finished)
  const rest = rows.every(r => r.period && !r.period.teaching && r.status === rows[0].status)
  return <article className="liveBox">
    <header className="cardRuler">
      <div className="flex min-w-0 items-center">
        <Button variant="ghost" className="liveCardName" aria-expanded={opened} title={group.names} onPress={() => fold(opened)}>
          {opened ? <ChevronDown/> : <ChevronRight/>}
          <span>{group.label}<small>{finished ? rows[0].status : rows.length + (rows.length===1 ? " section" : " sections")}</small></span>
        </Button>
        <Button variant="ghost" size="icon-sm" className="min-h-6 min-w-6" aria-label={"Hide " + group.name} onPress={hide}><EyeOff/></Button>
      </div>
      <Ruler group={group} board={board} select={select}/>
    </header>
    {opened && <>
      {rest ? <p className="bg-muted p-2 text-[13px]">{rows[0].status} · {rows.length} sections · Ends at {clock(rows[0].period.z)}</p> : <Sections rows={rows}/>}
      <Available rows={rows} board={board} openTeacher={openTeacher}/>
    </>}
  </article>
}

function WingBoard({ groups, board, select, openTeacher, data, focus, setFocus }) {
  const current = groups.find(g => g.key === focus) || groups.find(g => g.rows.some(r => r.period?.teaching)) || groups[0]
  const columns = data.wings.flatMap(w => groups.map(g => ({
    w, g, rows: g.rows.filter(r => r.wingId === w.id),
  })).filter(c => c.rows.length))
  return <>
    <Tabs className="liveBox min-w-0 gap-0" selectedKey={current.key} onSelectionChange={setFocus}>
      <TabsList aria-label="Bell timings" className="max-w-full justify-start overflow-x-auto rounded-none">
        {groups.map(g => <TabsTrigger key={g.key} id={g.key} className="min-h-6 flex-none rounded-md px-3 text-[13px]">{g.name}</TabsTrigger>)}
      </TabsList>
      {groups.map(g => <TabsContent key={g.key} id={g.key}><Ruler group={g} board={board} select={select}/></TabsContent>)}
    </Tabs>
    <div className="wingColumns">
      {columns.map(({ w,g,rows }) => <article key={w.id + "/" + g.key} aria-label={w.name + " · " + g.names}
        className={"liveBox wingColumn " + (g===current ? "selectedWing" : "mutedWing")}>
        <Button className="wingHeading" variant="ghost" aria-pressed={g===current} onPress={() => setFocus(g.key)}>
          <span>{w.name} ({rows.length})</span><small>{g.label}</small>
        </Button>
        <Sections vertical rows={rows}/>
        <Available vertical rows={rows} board={board} openTeacher={openTeacher}/>
      </article>)}
    </div>
  </>
}

export function LiveBoardView({ data, stale = false, scope = "local" }) {
  const [now, setNow] = useState(() => new Date())
  const [inspection, inspect] = useState(null)
  const [zoom, setZoom] = useState(100)
  const [search, setSearch] = useState("")
  const [focus, setFocus] = useState(null)
  const [arranging, arrange] = useState(false)
  const [teacher, openTeacher] = useState(null)
  const root = useRef(null)
  const [full, setFull] = useState(false)
  const storageKey = "live-layout/" + scope + "/" + data.id
  const [layout, setLayout] = useState(() => readLayout(storageKey))
  const save = patch => {
    const next = { ...layout, ...patch }
    setLayout(next)
    try { localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* Keep the layout in memory. */ }
  }
  const toggle = key => save({ hidden: layout.hidden.includes(key) ? layout.hidden.filter(k => k!==key) : [...layout.hidden,key] })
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
  const board = liveBoard(data, day, inspection?.time || current.time, period)
  const select = p => inspect({ day, time: clock(p.a), period: p })
  const rank = group => layout.order.includes(group.key) ? layout.order.indexOf(group.key) : Infinity
  const groups = [...board.groups].sort((a,b) => rank(a)-rank(b))
  const term = search.trim().toLowerCase()
  const matches = value => String(value || "").toLowerCase().includes(term)
  const visible = groups.filter(g => layout.vertical || !layout.hidden.includes(g.key))
  const filtered = visible.map(g => ({ ...g, rows: g.rows.filter(r =>
    !term || [r.name,r.wingName,r.status,...r.scheduled.flatMap(l => [l.subject,l.teacher,l.room])].some(matches)) }))
    .filter(g => g.rows.length)
  const free = term ? [...new Map(visible.flatMap(g => board.availability(g.rows).flatMap(b => b.people))
    .filter(t => matches(t.name)).map(t => [t.id,t])).values()] : []
  const mode = stale ? "Last loaded" : inspection || !data.published || !data.active ? "Preview" : "Live"
  const hidden = groups.length-visible.length
  const viewProps = { board, select, openTeacher }
  return <section ref={root} className="liveBoard flex min-w-0 flex-col gap-2 bg-background" aria-label="School timetable dashboard">
    {!data.published && <p>Draft preview. Publish this timetable to enable its live dashboard.</p>}
    {data.published && !data.active && <p>Preview of an inactive published timetable.</p>}
    {stale && <p role="status">Free in saved schedule only. Refresh to confirm availability.</p>}
    <div className="liveToolbar flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Layout" className="flex rounded-lg border bg-card p-0.5">
        {[false,true].map(v => <Button key={String(v)} variant={!!layout.vertical===v?"secondary":"ghost"} aria-pressed={!!layout.vertical===v}
          onPress={() => save({vertical:v})}>{v?"Wing View":"Card View"}</Button>)}
      </div>
      <Input type="search" aria-label="Filter sections, lessons or teachers" placeholder="Class, teacher, subject or room" value={search} onChange={e=>setSearch(e.target.value)} className="min-w-0 flex-[1_1_14rem]"/>
      <ZoomControls minZoom={100} zoomLevel={zoom} onZoomChange={setZoom}/>
      {document.fullscreenEnabled && <Button variant="outline" size="icon" aria-label={full?"Exit full screen":"Full screen"}
        onPress={() => full ? document.exitFullscreen() : root.current.requestFullscreen()}>{full?<Minimize/>:<Maximize/>}</Button>}
    </div>
    <div className="liveToolbar flex flex-wrap items-center gap-2 rounded-lg border bg-card p-1">
      <span className={"liveState " + (mode==="Live"?"running":"")}><Clock size={14}/>{mode}</span>
      <b className="tabular-nums">{shortDay(day)} · {clock(board.at)}{period && "–"+clock(period.z)} IST</b>
      {inspection && <Button variant="outline" onPress={() => inspect(null)}><RotateCcw/>Return to live</Button>}
      <div className="ml-auto flex flex-wrap" role="group" aria-label="Weekday">
        {ALL_WEEKDAYS.map(d => <Button key={d} variant={day===d?"secondary":"ghost"} aria-pressed={day===d}
          onPress={() => inspect({day:d,time:clock(board.at)})}>{shortDay(d)}</Button>)}
      </div>
      {!layout.vertical && !!groups.length && <Button variant="outline" onPress={()=>arrange(true)}>Arrange cards{hidden>0 && " · "+hidden+" hidden"}</Button>}
    </div>
    {term && <p>{filtered.reduce((n,g)=>n+g.rows.length,0)} of {groups.reduce((n,g)=>n+g.rows.length,0)} sections</p>}
    {free.length>0 && <p>Available · {free.map(t=>t.name).join(", ")}</p>}
    <div className="liveContent" style={{zoom:zoom/100}}>
      {!filtered.length ? <p role="status">{!groups.length ? "No classes scheduled for " + shortDay(day) + ". Choose another weekday." :
        !visible.length ? "All cards hidden. Use Arrange cards to restore them." : "No matching sections"}</p> :
        layout.vertical ? <WingBoard {...viewProps} groups={filtered} data={data} focus={focus} setFocus={setFocus}/> :
        filtered.map(g => <BellCard key={g.key} {...viewProps} group={g} searching={!!term} hide={()=>toggle(g.key)}/>)}
    </div>
    {arranging && <Arrange groups={groups} layout={layout} save={save} toggle={toggle} close={()=>arrange(false)}/>}
    {teacher && <Dialog isOpen onOpenChange={v=>{if(!v)openTeacher(null)}}>
      <DialogTitle>{teacher.name}</DialogTitle>
      <p>Wings · {teacher.wings.length?data.wings.filter(w=>teacher.wings.includes(w.id)).map(w=>w.name).join(", "):"All wings"}</p>
      <p>{[...new Set(data.lessons.filter(l=>l.teacher_id===teacher.id).map(l=>l.subject).filter(Boolean))].join(", ")}</p>
    </Dialog>}
  </section>
}
