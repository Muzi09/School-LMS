import { useLayoutEffect, useRef, useState } from "react"
import { DoorOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import { clock, duration } from "../lessonTime"
import { alignSections } from "./alignSections"

function watchWidth(node, update) {
  update()
  if (typeof ResizeObserver === "undefined") return
  let frame
  let width = node.clientWidth
  const observer = new ResizeObserver(() => {
    if (width === node.clientWidth) return
    width = node.clientWidth
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(update)
  })
  observer.observe(node)
  return () => { observer.disconnect(); cancelAnimationFrame(frame) }
}

export function Ruler({ group, board, select }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const node = ref.current
    const update = () => {
      for (const tick of node.children) {
        const next = tick.nextElementSibling
        tick.toggleAttribute("data-line-end", !next || next.offsetTop !== tick.offsetTop || tick.dataset.end !== next.dataset.start)
      }
    }
    return watchWidth(node, update)
  })
  return <div ref={ref} className="liveRuler" role="group" aria-label={group.names}>
    {group.periods.map((p, i) => {
      const active = p.a <= board.at && board.at < p.z
      const title = p.title + " · " + clock(p.a) + "–" + clock(p.z)
      return <Button key={p.a} variant="ghost" className="liveTick" aria-label={title} title={p.description + " · " + title}
        data-start={p.a} data-end={p.z} aria-pressed={active} onPress={() => select(p)}
        style={{ flexGrow: p.z - p.a, marginLeft: i && group.periods[i-1].z !== p.a ? 44 : 0 }}>
        <time>{clock(p.a)}</time><span>{p.title}</span><small>{duration(p.z-p.a)}</small>
        <time className="finish">{clock(p.z)}</time>
        {active && <i style={{width: (board.at-p.a)*100/(p.z-p.a)+"%"}}/>}
      </Button>
    })}
  </div>
}

function Lesson({ row }) {
  const text = key => [...new Set(row.scheduled.map(l => l[key]).filter(Boolean))].join(" / ")
  const missing = row.period?.teaching && (!row.scheduled.length || row.scheduled.some(l => !l.teacher && !l.teacher_id))
  const kind = !row.period ? "inactive" : !row.period.teaching ? "recess" : missing ? "unassigned" : "teaching"
  const split = row.scheduled.length > 1
  const measuring = !row.period && row.next && row.scheduled.length
  return <div className={"liveTile " + kind + (measuring ? " upcoming" : "")} title={row.wingName}>
    <strong className="code">{row.name}</strong>
    {row.status && <span className="statusText">{row.status}</span>}
    {split ? <div className="parallel">{row.scheduled.map((l, i) =>
      <div key={i}><b>{l.subject || "Lesson"}</b> · {l.teacher || "Teacher unassigned"}{l.room && " · " + l.room}</div>)}</div>
      : row.scheduled.length > 0 && <>
        <b>{text("subject") || "Lesson"}</b>
        <span className="personName">{text("teacher") || "Teacher unassigned"}</span>
        {text("room") && <span className="location"><DoorOpen size={13} aria-label="Room"/>{text("room")}</span>}
      </>}
  </div>
}

export function Sections({ rows, vertical = false }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    if (vertical) return
    const node = ref.current
    return watchWidth(node, () => alignSections(node))
  })
  const grades = new Map()
  for (const row of rows) {
    const key = row.wingId + "/" + row.class_name
    if (!grades.has(key)) grades.set(key, [])
    grades.get(key).push(row)
  }
  return <div ref={ref} className={vertical ? "verticalLessons" : "liveRows"}>
    {[...grades].map(([key, group]) => <div className="liveGrade" key={key}>
      {group.map(row => <Lesson key={row.id} row={row}/>)}
    </div>)}
  </div>
}

export function Available({ rows, board, vertical = false, openTeacher }) {
  const [expanded, setExpanded] = useState(false)
  if (!rows.some(r => r.period)) return null
  const buckets = board.availability(rows)
  const total = buckets.reduce((n, b) => n + b.people.length, 0)
  const onBreak = !rows.some(r => r.period?.teaching)
  const limit = vertical ? 2 : 6
  const hidden = buckets.reduce((n, b) => n + Math.max(0, b.people.length-limit), 0)
  if (onBreak && !expanded) return <Button variant="ghost" className="liveMore" onPress={() => setExpanded(true)}>Available teachers ({total})</Button>
  return <div className="liveRoster" role="group" aria-label="Available teachers">
    {!total && <span>No teachers available</span>}
    {buckets.map(b => <div key={b.id} className="livePeople">
      <strong>{b.label} ({b.people.length})</strong>
      <div>{b.people.slice(0, expanded ? undefined : limit).map(t =>
        <Button key={t.id} variant="ghost" onPress={() => openTeacher(t)}>{t.name || "Name unavailable"}</Button>)}</div>
    </div>)}
    {(hidden > 0 || onBreak) && <Button variant="ghost" className="liveMore" onPress={() => setExpanded(!expanded)}>
      {expanded ? "Show less" : "+" + hidden + " more"}
    </Button>}
  </div>
}
