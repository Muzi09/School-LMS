import { useMemo, useState } from "react"
import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { teacherRecords, weeklyLoad } from "./assignmentTools"
import { DutyPicker } from "./DutyPicker"
import { dutyGroups, sectionName, subjectName, teacherWorkspace, wingNames } from "./teacherDuties"

function DutyChip({cell,save,disabled}) {
  const section=sectionName(cell)
  const label=subjectName(cell.subject)+" · "+section
  return <span className="group/chip inline-flex max-w-full items-center rounded-lg border bg-card">
    <span className="min-w-0 px-2 py-1 text-[13px] font-medium">{section}</span>
    <Button variant="ghost" className="size-7 shrink-0 rounded-l-none px-0 text-muted-foreground hover:text-destructive [@media(hover:hover)]:opacity-0 group-hover/chip:opacity-100 group-focus-within/chip:opacity-100"
      title={"Unassign "+label} aria-label={"Unassign "+label} isDisabled={disabled}
      onPress={()=>save([cell],null)}><X className="size-4"/></Button>
  </span>
}

function Responsibilities({record,classes,teachers,wings,term,save,busy,unavailable,slots,allowed,timetable}) {
  const {person}=record
  const {available,current}=useMemo(()=>teacherWorkspace(classes,person,wings),[classes,person,wings])
  const assignments=dutyGroups(current)
  const homerooms=assignments.get(null)||[]
  assignments.delete(null)
  const loads=slots?weeklyLoad(slots,person.id):null
  const picker={available,person,teachers,save,busy,disabled:unavailable}
  const chip=c=><DutyChip key={c.key} cell={c} save={save} disabled={unavailable||busy}/>
  return <article className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
    <header className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="text-[18px] font-semibold">{person.name}</h2>
        <p className="text-[12px] text-muted-foreground">{wingNames(person,wings).join(" · ")||"No assigned wings"}</p>
        <p className="mt-1 text-[13px]">{assignments.size} {assignments.size===1?"subject":"subjects"} · {record.sections.size} {record.sections.size===1?"section":"sections"}
          {loads && " · "+loads.lessons.length+" published periods/week"}</p>
      </div>
    </header>
    {busy && <p role="status" className="text-[13px]">Checking and saving assignment…</p>}
    <section className="border-y py-2">
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">Class teacher</h3>
        <DutyPicker {...picker} label="Assign class teacher" initial={null}/>
      </div>
      <div className="flex flex-wrap gap-1 py-1">{homerooms.length?homerooms.map(chip):
        <span className="text-[13px] text-muted-foreground">No class teacher duties</span>}</div>
    </section>
    <section>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-[15px] font-semibold">Subject assignments</h3>
        <DutyPicker {...picker} label="Assign subject"/>
      </div>
      {!assignments.size && <p className="text-[13px] text-muted-foreground">No subjects assigned.</p>}
      <div className="overflow-hidden rounded-lg">
        {[...assignments].map(([id,items])=>{
          const name=subjectName(items[0].subject)
          return <div key={id} className="flex flex-wrap items-center gap-2 px-2 py-2 odd:bg-muted/60">
            <span className={"min-w-0 basis-full @lg/school:basis-44 text-[14px] font-medium "+(term && name.toLowerCase().includes(term)?"bg-primary/10 text-primary underline underline-offset-4":"")}>{name}</span>
            <div className="flex min-w-0 flex-1 basis-44 flex-wrap items-center gap-1">
              {items.map(chip)}
              <DutyPicker {...picker} compact label={"Assign more sections for "+name} initial={id}/>
            </div>
          </div>
        })}
      </div>
    </section>
    {allowed && !loads && <p className="text-[13px] text-muted-foreground">{timetable.isLoading?"Loading timetable…":timetable.isError?"Weekly schedule unavailable.":"No published timetable."}</p>}
    {!!loads?.overlaps.length && <details className="text-[13px] text-amber-800 dark:text-amber-300">
      <summary className="cursor-pointer">{loads.overlaps.length} possible timetable overlaps</summary>
      {loads.overlaps.map((text,i)=><p key={i}>{text}</p>)}
    </details>}
  </article>
}

export function TeachersView({ classes, teachers, wings, scope, save, busy, unavailable, slots, allowed, timetable }) {
  const [query,search]=useState("")
  const [selected,select]=useState(null)
  const term=query.trim().toLowerCase()
  const records=useMemo(()=>teacherRecords(classes,teachers),[classes,teachers]).filter(r=>{
    const duties=[...r.duties,...r.homerooms]
    if (scope!=="all" && !r.person.assigned_wing_ids?.includes(scope) &&
      !duties.some(d=>(d.grade.wing_id || "unassigned")===scope)) return false
    return [r.person.name,...wingNames(r.person,wings),...r.duties.map(d=>subjectName(d.subject)),...duties.map(sectionName),...duties.map(d=>d.grade.name)]
      .some(value=>value.toLowerCase().includes(term))
  })
  const active=records.find(r=>r.person.id===selected) || records[0]
  return <div className="grid min-w-0 gap-4 @4xl/school:grid-cols-[minmax(255px,30%)_minmax(0,1fr)]">
    <aside aria-label="Teaching staff" className="min-w-0 self-start rounded-xl border bg-card">
      <div className="relative m-2"><Search className="absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground"/>
        <Input type="search" value={query} onChange={e=>search(e.target.value)} aria-label="Search teachers, wings, subjects or sections"
          placeholder="Teacher, wing, subject or section" className="h-9 rounded-lg pl-8 text-[14px]"/></div>
      <div className="relative max-h-48 scroll-pt-7 overflow-auto overscroll-y-contain px-1 pb-1 @4xl/school:max-h-[64dvh]" data-school-scroll="teachers">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-card px-2 py-0.5 text-[12px] leading-4 font-normal text-muted-foreground">
          <span>Teacher</span>
          <span title="Each subject counts once per section taught">Assignments</span>
        </div>
        {records.map(r=><Button key={r.person.id} variant="ghost" aria-pressed={active===r}
          aria-label={r.person.name+", "+r.duties.length+(r.duties.length===1?" assignment":" assignments")}
          className="flex h-auto min-h-8 w-full justify-start rounded-md px-2 py-1 text-left text-[14px] leading-5 whitespace-normal aria-pressed:bg-primary/10 aria-pressed:text-primary"
          onPress={()=>select(r.person.id)}>
          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{r.person.name}</span>
          <span className="text-[13px] font-normal tabular-nums">{r.duties.length}</span>
        </Button>)}
      </div>
    </aside>
    {!active ? <p role="status" className="p-4">{unavailable?"Teacher data unavailable.":"No teachers in this selection."}</p> :
      <Responsibilities key={active.person.id} record={active} {...{classes,teachers,wings,term,save,busy,unavailable,slots,allowed,timetable}}/>}
  </div>
}
