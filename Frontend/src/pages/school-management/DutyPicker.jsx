import { useState } from "react"
import { ArrowLeft, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverDialog, PopoverTrigger } from "@/components/ui/popover"
import { teacherId } from "./schoolWorkspace"
import { sectionName, subjectName } from "./teacherDuties"
import { toggle } from "./subjectDraft"

function Check({checked,disabled=false,change,children}) {
  return <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 hover:bg-muted has-disabled:cursor-default">
    <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={checked} disabled={disabled}
      onChange={e=>change(e.target.checked)}/>{children}
  </label>
}

function Picker({available,person,teachers,initial,save,busy}) {
  const [subject,choose]=useState(initial)
  const [query,search]=useState("")
  const [keys,select]=useState([])
  const term=query.trim().toLowerCase()
  const matches=name=>name.toLowerCase().includes(term)
  const options=[...available].filter(([id,cells])=>id!==null && matches(subjectName(cells[0].subject)))
  const cells=available.get(subject)||[]
  const groups=new Map()
  for(const cell of cells) {
    if(!matches(cell.grade.name+" "+cell.section.name+" "+sectionName(cell))) continue
    if(!groups.has(cell.grade.id)) groups.set(cell.grade.id,[])
    groups.get(cell.grade.id).push(cell)
  }
  const selected=cells.filter(c=>keys.includes(c.key) && teacherId(c.subject)!==person.id)
  const picking=subject===undefined
  const placeholder=picking?"Search subjects":"Search class or section"
  function switchTo(id) {choose(id);search("");select([])}
  return <>
    <div className="flex items-center gap-1 p-2 pb-0">
      {!picking && initial===undefined && <Button variant="ghost" size="icon-sm" aria-label="Back to subjects" onPress={()=>switchTo(undefined)}><ArrowLeft/></Button>}
      <strong className="min-w-0">{picking?"Assign subject":subject===null?"Assign class teacher":cells.length?subjectName(cells[0].subject):"Assign sections"}</strong>
    </div>
    <div className="p-2"><Input key={String(subject)} type="search" autoFocus aria-label={placeholder} placeholder={placeholder}
      className="h-10 rounded-lg text-[14px]" value={query} onChange={e=>search(e.target.value)}/></div>
    <div className="min-h-0 max-h-[42dvh] overflow-y-auto px-1 pb-1">
      {picking ? options.map(([id,items])=><Button key={id} variant="ghost"
        className="h-auto min-h-10 w-full justify-start whitespace-normal text-left" onPress={()=>switchTo(id)}>
        {subjectName(items[0].subject)}
      </Button>) : [...groups].map(([id,items])=>{
        const free=items.filter(c=>teacherId(c.subject)!==person.id)
        return <div key={id} className="border-t py-1">
          <Check disabled={!free.length} checked={free.every(c=>keys.includes(c.key))}
            change={v=>select(free.reduce((list,c)=>toggle(list,c.key,v),keys))}>
            <strong>{items[0].grade.name}</strong>
          </Check>
          {items.map(c=>{
            const owner=teacherId(c.subject)
            const mine=owner===person.id
            return <Check key={c.key} checked={mine||keys.includes(c.key)} disabled={mine} change={v=>select(toggle(keys,c.key,v))}>
              <span className="min-w-12">{sectionName(c)}</span>
              <span className="ml-auto text-right text-[12px] text-muted-foreground">{mine?"Already assigned":owner?
                c.subject.teacher?.name||teachers.find(t=>t.id===owner)?.name||"Assigned teacher":"Unassigned"}</span>
            </Check>
          })}
        </div>
      })}
      {!(picking?options.length:groups.size) && <p className="p-3 text-muted-foreground">{term?"No matches.":"No eligible options in assigned wings."}</p>}
    </div>
    {!picking && <div className="flex items-center justify-between border-t p-2">
      <span>{selected.length} selected</span>
      <Button size="sm" isDisabled={busy || !selected.length} onPress={()=>save(selected)}>{busy?"Saving…":selected.some(c=>teacherId(c.subject))?"Review replacement":"Assign"}</Button>
    </div>}
  </>
}

export function DutyPicker({label,initial=undefined,compact=false,available,person,teachers,save,busy,disabled}) {
  const [open,setOpen]=useState(false)
  return <PopoverTrigger isOpen={open} onOpenChange={v=>{if(!busy)setOpen(v)}}>
    <Button variant="ghost" size="sm" isDisabled={disabled || (busy && !open)} aria-label={label} title={label}
      className="min-h-9 gap-1 px-2 text-[13px] text-primary"><Plus/>{!compact && "Assign"}</Button>
    <Popover placement="bottom end" offset={4} className="w-[320px] max-w-[92vw] overflow-hidden rounded-xl">
      <PopoverDialog aria-label={label} className="text-[14px] [overflow-wrap:anywhere]">
        <Picker {...{available,person,teachers,initial,busy}} save={async cells=>{if(await save(cells,person.id))setOpen(false)}}/>
      </PopoverDialog>
    </Popover>
  </PopoverTrigger>
}
