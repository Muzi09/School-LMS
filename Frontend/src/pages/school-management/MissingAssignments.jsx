import { useState } from "react"
import { Dialog, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { teacherId } from "./schoolWorkspace"
import { changesFor } from "./assignmentTools"
import { duties, suggestions } from "./teacherOps"
import { toggle } from "./subjectDraft"

function Choice({label,value,items,empty="",onChange}) {
  return <label className="grid min-w-0 gap-1">{label}
    <select className="h-9 min-w-0 rounded-lg border bg-background px-2" value={value}
      onChange={e=>onChange(e.target.value)}>
      <option value="">{empty||"Choose…"}</option>
      {items.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
    </select></label>
}
function Check({children,value,set}) {
  return <label className="flex min-h-8 items-center gap-2"><input className="size-4 accent-primary" type="checkbox"
    checked={value} onChange={e=>set(e.target.checked)}/>{children}</label>
}
export function MissingAssignments({classes,teachers,wings,stats,close,review}) {
  const [scope,setScope]=useState("")
  const [subject,setSubject]=useState("")
  const [exceptions,exclude]=useState([])
  const [choices,choose]=useState({})
  const missing=duties(classes).filter(c=>!teacherId(c.subject))
  const grades=[...new Map(missing.map(c=>[c.grade.id,c.grade])).values()]
  const scoped=missing.filter(c=>!scope || String(c.grade.id)===scope)
  const subjects=[...new Map(scoped.map(c=>[c.subject.id,c.subject])).values()]
  const groups=new Map()
  for(const c of scoped) {
    if(subject && String(c.subject.id)!==subject) continue
    const key=c.grade.id+"/"+c.subject.id
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(c)
  }
  const edits=[...groups].flatMap(([key,items])=>choices[key]
    ? items.filter(c=>!exceptions.includes(c.key)).map(c=>({...c,next:choices[key]}))
    : [])
  const changes=changesFor(edits,teachers,wings)
  const reset=()=>{exclude([]);choose({})}
  return <Dialog isOpen onOpenChange={open=>{if(!open)close()}} className="gap-3 sm:max-w-lg">
    <DialogTitle>Fill missing assignments</DialogTitle>
    <div className="grid max-h-[62dvh] gap-3 overflow-y-auto p-1 text-sm">
      <Choice label="Class" items={grades} value={scope} empty="Whole school"
        onChange={id=>{setScope(id);setSubject("");reset()}}/>
      <Choice label="Subject" items={subjects} value={subject} empty="All subjects"
        onChange={id=>{setSubject(id);reset()}}/>
      {!groups.size && <p>No missing assignments.</p>}
      {[...groups].map(([key,items])=>{
        const active=items.filter(c=>!exceptions.includes(c.key))
        return <div className="grid gap-1 border-t pt-2" key={key}>
          <Choice label={items[0].grade.name+" · "+items[0].subject.name}
            items={suggestions(teachers,items,wings,stats)}
            value={choices[key]||""} onChange={id=>choose({...choices,[key]:id})}/>
          {items.length>1 && <div className="flex flex-wrap gap-x-4">{items.map(c=>
            <Check key={c.key} value={active.includes(c)} set={v=>exclude(toggle(exceptions,c.key,!v))}>{c.section.name}</Check>
          )}</div>}
          {items.length===1 && <span className="text-muted-foreground">Section {items[0].section.name}</span>}
        </div>
      })}
    </div>
    <div className="flex justify-end gap-2">
      <Button variant="outline" onPress={close}>Cancel</Button>
      <Button isDisabled={!changes.length} onPress={()=>review({changes})}>Review changes ({changes.length})</Button>
    </div>
  </Dialog>
}
