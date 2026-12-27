import { useMatrixSelection } from "./useMatrixSelection"
import { matrixWidths } from "./assignmentTools"
import "./teacherMatrix.css"
import { useState, useMemo } from "react"
import { DoorOpen, MoreHorizontal, Pencil, Undo2, Redo2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenuTrigger, DropdownMenu, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { sectionDisplayName } from "@/lib/sectionNames"
import { visibleAssignments } from "./matrixTools"
import { Combobox } from "@/components/ui/combobox"
import { classTeacherOptions, teacherId } from "./schoolWorkspace"
import { RoomEditor } from "./RoomEditor"

export function Actions({ label, actions, remove = undefined }) {
  return <DropdownMenuTrigger>
    <Button variant="ghost" size="icon" aria-label={label} title={label}><MoreHorizontal/></Button>
    <DropdownMenu aria-label={label} className="w-56 max-w-[90vw]">
      {actions.map(([name, action, disabled]) => <DropdownMenuItem key={name} textValue={name} isDisabled={!!disabled} onAction={action}>{name}</DropdownMenuItem>)}
      {remove && <DropdownMenuSeparator/>}
      {remove && <DropdownMenuItem variant="destructive" onAction={remove[1]}>{remove[0]}</DropdownMenuItem>}
    </DropdownMenu>
  </DropdownMenuTrigger>
}

export function ReviewPanel({ issues, onGo }) {
  const grouped = new Map()
  for (const issue of issues) {
    if (!grouped.has(issue.kind)) grouped.set(issue.kind, [])
    grouped.get(issue.kind).push(issue)
  }
  return <section aria-label="Pending setup" className="grid max-h-[45dvh] gap-3 overflow-auto p-1">
    {!issues.length && <p>No pending assignments.</p>}
    {[...grouped].map(([kind, entries]) => <div key={kind}>
      <h3 className="mb-1 text-[14px] font-semibold">{kind} ({entries.length})</h3>
      {entries.map((issue,i) => <Button variant="link" key={i} className="flex h-auto min-h-8 w-full justify-start px-0 text-left text-[13px] whitespace-normal"
        onPress={() => onGo(issue)}>{issue.label}</Button>)}
    </div>)}
  </section>
}

const first = "sticky left-0 z-10 border-r bg-card px-3 py-2 text-left text-[13px] font-medium"
function highlightColumn(event) {
  const table=event.currentTarget
  const cell=event.target.closest("td,th")
  if (!cell || !table.contains(cell)) return
  const header=table.rows[0].cells[cell.cellIndex]
  if (header?.hasAttribute("data-axis")) return
  clearColumn(event)
  header?.setAttribute("data-axis","")
  table.querySelectorAll("col")[cell.cellIndex]?.setAttribute("data-axis","")
}

function clearColumn(event) {
  event.currentTarget.querySelectorAll("[data-axis]").forEach(node=>node.removeAttribute("data-axis"))
}

export function Matrix({ header, teachers, stats=new Map(), workspace = undefined, grade, teacherPicker, onManage, onClassTeacher, unavailable, issues, pendingOnly }) {
  const [room, setRoom] = useState(null)
  const {rows,sections,mixed} = useMemo(()=>visibleAssignments(grade,issues,pendingOnly),[grade,issues,pendingOnly])
  const classOptions=useMemo(()=>classTeacherOptions(teachers,stats),[teachers,stats])
  const selection=useMatrixSelection(grade,rows,sections,workspace,unavailable || !workspace?.review)
  const {selected, keys}=selection
  const widths=useMemo(()=>{
    const ctx=typeof CanvasRenderingContext2D!=="undefined" && document.createElement("canvas").getContext("2d")
    if (ctx) ctx.font="500 13px system-ui"
    return matrixWidths(sections,rows,text=>ctx ? ctx.measureText(text).width : text.length*7)
  },[sections,rows])
  const total=widths.reduce((a,b)=>a+b,0)
  const firstWidth=mixed?0:140
  const choosing=selected.length>0
  const missingClassTeacher = sec => issues.some(i=>i.section?.id===sec.id && i.kind==="Class teachers")
  const missingSubjects = sec => issues.some(i=>i.section?.id===sec.id && i.kind==="Missing subjects")
  const label = sec => sectionDisplayName(sec.name)
  return <>
    {header(workspace?.review && <>
      {workspace.undo && <Button variant="ghost" size="icon-sm" aria-label="Undo" title="Undo teacher changes" isDisabled={unavailable} onPress={workspace.undo}><Undo2/></Button>}
      {workspace.redo && <Button variant="ghost" size="icon-sm" aria-label="Redo" title="Redo teacher changes" isDisabled={unavailable} onPress={workspace.redo}><Redo2/></Button>}
    </>)}
    {workspace?.saving && <span role="status" className="text-xs">Saving…</span>}
    {choosing && <div data-selection-bar="" className="fixed bottom-4 left-1/2 z-40 flex w-max max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-1 rounded-xl border bg-card p-2 text-[13px] shadow-lg">
      <span role="status" className="mr-1 border-r px-2 font-medium">{selected.length} selected</span>
      <Button size="sm" isDisabled={unavailable} onPress={()=>workspace.review({pick:true,cells:selected})}>Assign teacher</Button>
      {selected.some(c=>teacherId(c.subject)) && <Button size="sm" variant="ghost" isDisabled={unavailable} onPress={()=>selection.clear(selected)}>Unassign</Button>}
      <Button variant="ghost" size="icon-sm" aria-label="Clear selection" title="Clear selection" onPress={selection.reset}><X/></Button>
    </div>}
    <div data-school-scroll="matrix" role="region" aria-label="Teacher assignment matrix" tabIndex={0} style={{scrollPaddingLeft:firstWidth}}
      className="max-h-[74dvh] overflow-auto rounded-xl border bg-card scroll-pt-24 focus-visible:ring-2 focus-visible:ring-ring">
      <table aria-label="Teacher assignment matrix" {...selection.handlers} onMouseOver={highlightColumn} onFocusCapture={highlightColumn} onMouseLeave={clearColumn} onBlurCapture={clearColumn} className="teacherMatrix w-full table-fixed border-separate border-spacing-0 text-left text-[13px]"
        style={{minWidth:firstWidth + sections.length*181}}>
        <colgroup>{!mixed && <col style={{width:firstWidth}}/>}
          {widths.map((width,i)=><col key={sections[i].id} style={{width:"calc("+100*width/total+"% - "+firstWidth*width/total+"px)"}}/>)}
        </colgroup>
        <thead><tr>
          {!mixed && <th scope="col" className={first + " top-0 z-30 bg-muted"}>Subject</th>}
          {sections.map(sec => {
            const teacher=sec.class_teacher?.name || teachers.find(t=>t.id===sec.class_teacher_id)?.name
            return <th scope="col" key={sec.id} id={"school-section-"+sec.id} tabIndex={-1}
              data-selected={selected.some(c=>c.section===sec)}
              className="sticky top-0 z-20 border-r bg-muted align-top focus:ring-2 focus:ring-inset focus:ring-primary">
              <div className="flex flex-wrap items-center gap-0.5">
                <button type="button" className="group mr-auto inline-flex min-w-0 items-center gap-1.5 rounded-md px-1 text-left text-[14px] font-semibold enabled:hover:text-primary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  aria-label={"Edit subjects for Section "+label(sec)}
                  title={"Edit subjects for Section "+label(sec)}
                  disabled={!onManage}
                  onClick={()=>onManage(grade,sec)}>
                  <span className="min-w-0">Section {label(sec)}</span>
                  <Pencil aria-hidden="true" className="size-3 shrink-0 text-muted-foreground group-hover:text-primary group-focus-visible:text-primary"/>
                </button>
                <Button variant="ghost" size="sm" className="h-auto max-w-[45%] shrink-0 gap-1 px-1 py-0.5 text-xs whitespace-normal text-muted-foreground"
                  onPress={()=>setRoom({section:sec})} aria-label={"Edit room for "+label(sec)} title="Edit section room">
                  <DoorOpen className="size-3.5"/>{sec.room_number || "Set room"}
                </Button>
              </div>
              <div className={"flex items-center rounded-md px-1 "+(missingClassTeacher(sec)?"bg-amber-500/10 text-amber-800 dark:text-amber-300":"text-primary")}>
                <span aria-hidden="true" className="shrink-0 text-[11px] font-normal text-muted-foreground/60">CT :</span>
                <div className="min-w-0 flex-1">
                  <Combobox optionHints minimumWidth={370} ariaLabel={"Class teacher for "+label(sec)+": "+(teacher || "Assign teacher")}
                    value={String(sec.class_teacher_id ?? sec.class_teacher?.id ?? "")}
                    options={[{value:"",label:"Unassigned"},...classOptions]}
                    disabled={unavailable || workspace?.savingClassTeacher}
                    autoOpen={workspace?.openClassTeacher===sec.id}
                    onOpenChange={open=>{if(open && workspace?.openClassTeacher===sec.id) workspace.clearClassTeacher()}}
                    onValueChange={id=>onClassTeacher(sec,id || null)}
                    searchPlaceholder="Search class teachers" placeholder={teacher || "Assign teacher"}
                    className="h-auto min-h-7 rounded-md bg-transparent px-1 py-0.5 text-[13px] text-inherit hover:bg-muted [&_span]:text-current [&_.truncate]:whitespace-normal [@media(hover:hover)]:[&_svg]:opacity-0 hover:[&_svg]:opacity-100 focus-visible:[&_svg]:opacity-100"
                    popoverClassName="max-h-64 shadow-lg [&_.truncate]:whitespace-normal [&_.truncate]:text-[13px]"/>
                </div>
              </div>
              {missingSubjects(sec) && <Button variant="link" onPress={()=>onManage(grade,sec)}>Add subjects</Button>}
            </th>
          })}
        </tr></thead>
        <tbody className="[&_td]:border-t [&_td]:border-r [&_th]:border-t">
          {rows.map(row => <tr key={row.id}>
            {!mixed && <th scope="row" className={first}>
              {row.parentName && <div className="text-[12px] text-muted-foreground">{row.parentName} · Split</div>}
              <div className="flex items-center justify-between gap-1">
                <button data-select-group="" type="button" className="text-left hover:underline" disabled={unavailable} onClick={()=>selection.group(c=>c.subject.id===row.id)}>{row.name}</button>
              </div>
            </th>}
            {sections.map(sec => {
              const sub = row.cells.get(sec.id)
              const override = sub && sec.room_overrides?.[sub.id]
              const key=sub ? sec.id+"/"+sub.id : undefined
              return <td key={sec.id} data-cell={key} data-selected={keys.includes(key)} data-edit={sub ? "" : undefined} className={sub?"group/cell":""}>{sub &&
                <div id={"target-subject-" + sec.id + "-" + sub.id} data-subject-card className="flex flex-wrap items-center gap-x-1">
                  <div draggable={!unavailable} className="min-w-0 flex-[1_1_78px]">{teacherPicker(sec,sub)}</div>
                  {mixed && <div className="order-first w-full px-1 pt-0.5 text-[13px] font-semibold">
                    {sub.parentName && <span className="font-normal text-muted-foreground">{sub.parentName} · </span>}
                    <button data-subject-select="" type="button" disabled={unavailable} className="text-left hover:underline" onClick={()=>selection.group(c=>c.subject.id===sub.id)}>{sub.name}</button>
                  </div>}
                  {!sec.single_room && <Button data-room="" variant="ghost" size="sm" className={"h-auto min-h-8 max-w-full px-1 text-[12px] whitespace-normal text-muted-foreground " +
                      (!override && !sec.room_reviews?.[sub.id] ? "[@media(hover:hover)]:opacity-0 group-hover/cell:opacity-100 group-focus-within/cell:opacity-100" : "")}
                    title="Subject room" aria-label={"Edit " + sub.name + " room for " + label(sec)}
                    onPress={() => setRoom({section:sec,subject:sub})}><DoorOpen/>{override || (sec.room_reviews?.[sub.id] ? "Review" : "")}</Button>}
                </div>}
              </td>
            })}
          </tr>)}
        </tbody>
      </table>
    </div>
    {!pendingOnly && !rows.length && <p className="text-muted-foreground">Select a section heading to add subjects.</p>}
    {room && <RoomEditor section={room.section} subject={room.subject} classLabel={grade.name} onClose={() => setRoom(null)}/>}
  </>
}
