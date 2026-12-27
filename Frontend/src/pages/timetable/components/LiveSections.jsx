import { useLayoutEffect, useRef, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { displayTime, duration } from "../lessonTime"

import { watchWidth } from "./useBoardWidth"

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
      const title = p.title + " · " + displayTime(p.a) + "–" + displayTime(p.z)
      return <Button key={p.a} variant="ghost" className="liveTick" aria-label={title} title={p.description + " · " + title}
        data-start={p.a} data-end={p.z} aria-pressed={active} onPress={() => select(p)}
        style={{ flexGrow: p.z - p.a, marginLeft: i && group.periods[i-1].z !== p.a ? 76 : 0 }}>
        <time>{displayTime(p.a)}</time><span>{p.title}</span><small>{duration(p.z-p.a)}</small>
        <time className="finish">{displayTime(p.z)}</time>
        {active && <i style={{width: (board.at-p.a)*100/(p.z-p.a)+"%"}}/>}
      </Button>
    })}
  </div>
}

function Lesson({ row, striped }) {
  const text = key => [...new Set(row.scheduled.map(l => l[key]).filter(Boolean))].join(" / ")
  const missing = row.period?.teaching && (!row.scheduled.length || row.scheduled.some(l => !l.teacher && !l.teacher_id))
  const lunch = /^(lunch|lunch break|short break|recess|break)$/i.test(text("subject").trim())
  const kind = !row.period ? "inactive" : !row.period.teaching || lunch ? "recess" : missing ? "unassigned" : "teaching"
  const split = row.scheduled.length > 1
  return <div className={"liveTile " + kind + (striped ? " stripe" : "") + (row.conflicts?.length ? " conflict" : "")} title={row.conflicts?.length ? "Possible overlap · "+row.conflicts.join(", ") : undefined}>
    <strong className="code">{row.name}{!!row.conflicts?.length && <AlertTriangle size={13} aria-label={"Possible timetable overlap · "+row.conflicts.join(", ")}/>}</strong>
    {row.status && (!row.period || !row.scheduled.length) && <span className="statusText">{row.status}</span>}
    {row.period && (split ? <div className="parallel">{row.scheduled.map((l, i) =>
      <div key={i}><b>{l.subject || row.status || "Lesson"}</b> · {l.teacher || "Teacher unassigned"}{l.room && " · " + l.room}</div>)}</div>
      : row.scheduled.length > 0 && <>
        <b>{text("subject") || row.status || "Lesson"}</b>
        <span className="personName">{text("teacher") || (kind === "recess" ? "" : "Teacher unassigned")}</span>
        {text("room") && <span className="location"><span className="sr-only">Room </span>{text("room")}</span>}
      </>)}
  </div>
}

export function Sections({rows}) {
  return <div className="verticalLessons">
    {rows.map((row,index)=><Lesson key={row.id} row={row} striped={index%2===1}/>)}
  </div>
}

function Names({bucket, label, openTeacher}) {
  const ref=useRef(null)
  const [expanded,expand]=useState(false)
  const [limit,setLimit]=useState(bucket.people.length)
  useLayoutEffect(()=>{
    const list=ref.current
    const viewport=window.matchMedia?.("(min-height: 900px)")
    function measure() {
      const items=Array.from(list.children)
      for(const item of items) item.hidden=false
      const lines=viewport?.matches?4:3
      let line=0, top=-1, count=items.length
      for(const [i,item] of items.entries()){
        if(item.offsetTop!==top){line++;top=item.offsetTop}
        if(line>lines){count=i;break}
      }
      if(!expanded) for(const item of items.slice(count)) item.hidden=true
      setLimit(count)
    }
    viewport?.addEventListener("change",measure)
    const stop=watchWidth(list,measure)
    return ()=>{stop?.();viewport?.removeEventListener("change",measure)}
  },[bucket.people,expanded])
  const hidden=bucket.people.length-limit
  return <div className="livePeople">
    <strong>{label} · {bucket.people.length}</strong>
    <div ref={ref} className="liveNames">
      {bucket.people.map(t=><Button key={t.id} variant="ghost" onPress={()=>openTeacher(t)}>{t.name || "Name unavailable"}</Button>)}
    </div>
    {hidden>0 && <Button variant="ghost" aria-expanded={expanded} className="liveMore" onPress={()=>expand(!expanded)}>
      {expanded ? "Show less" : "+" + hidden + " more"}
    </Button>}
  </div>
}

export function Available({ rows, buckets, openTeacher }) {
  if (!rows.some(r=>r.period)) return null
  return <div className="liveRoster" role="group" aria-label="Available teachers">
    {!buckets.length && <span>No teachers available</span>}
    {buckets.map(b=><Names key={b.id} bucket={b} openTeacher={openTeacher}
      label={b.id==="shared"?(buckets.length===1?"Free · Shared":"Shared"):"Free"}/>)}
  </div>
}
