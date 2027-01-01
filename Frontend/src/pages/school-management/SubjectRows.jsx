import { Fragment, useRef, useState } from "react"
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Ellipsis, GripVertical, Plus, X } from "lucide-react"
import { Tooltip, TooltipTrigger } from "@/components/ui/tooltip"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Popover, PopoverDialog, PopoverTrigger } from "@/components/ui/popover"
import { label, move, owners, toggle, placeSubject } from "./subjectDraft"
import { columnNeeds } from "./subjectLayout"
import { SubjectPicker } from "./SubjectPicker"

const checkbox="size-4 cursor-pointer accent-primary"
const field="h-8 w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 hover:border-border focus:border-primary focus:bg-background focus:outline-none"
const cell="px-1 py-0.5 border-b border-border/60"
export const selectStyle="h-8 min-w-0 max-w-full rounded-lg border bg-background px-2 text-[13px]"

export function InlineField({name,value,placeholder="",update,limit=100,autoFocus=false,inputRef=undefined,wrap=false}){
  const initial=useRef("")
  const Control=wrap?"textarea":"input"
  return <Control ref={inputRef} aria-label={name} title={value||placeholder} value={value} maxLength={limit} autoFocus={autoFocus}
    rows={wrap?1:undefined} placeholder={placeholder}
    className={field+" placeholder:text-muted-foreground "+(wrap?"!h-auto min-h-8 flex-1 resize-none py-1 leading-5 [field-sizing:content] [overflow-wrap:anywhere]":"")}
    onFocus={e=>{initial.current=value;e.target.select()}}
    onChange={e=>update(e.target.value.replace(/[\r\n]+/g," "))}
    onKeyDown={e=>{
      if(e.key==="Escape" || e.key==="Enter"){
        e.stopPropagation()
        e.preventDefault()
        if(e.key==="Escape") update(initial.current)
        e.currentTarget.blur()
      }
    }}/>
}

function AssignSections({sub,grade,draft,edit,pin}){
  const count=owners(draft,sub.id).length
  const all=count===grade.sections.length
  function assign(sections,checked){
    edit(next=>{
      for(const sec of sections){
        const row=next.sections[sec.id]
        row.ids=toggle(row.ids,sub.id,checked)
      }
    })
  }
  return <PopoverTrigger onOpenChange={value=>pin(value?sub.id:"")}>
    <Button variant="ghost" size="sm" className="h-7 shrink-0 gap-1 px-1.5 text-xs tabular-nums text-primary"
      aria-label={"Sections for "+sub.name} title={count+" of "+grade.sections.length+" sections"}>
      {all?"All":count+"/"+grade.sections.length}<ChevronDown className="size-3"/>
    </Button>
    <Popover placement="bottom" className="w-56 rounded-xl">
      <PopoverDialog aria-label={"Add "+sub.name+" to sections"} className="p-3 text-[13px]">
        <strong className="break-words pb-2">Add {sub.name} to</strong>
        <label className="flex items-center gap-2 border-b py-2"><input className={checkbox} type="checkbox"
          checked={all} ref={el=>{if(el) el.indeterminate=!!count && !all}}
          onChange={e=>assign(grade.sections,e.target.checked)}/>All sections</label>
        <div className="max-h-60 overflow-y-auto">{grade.sections.map(sec=>
          <label key={sec.id} className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-2 hover:bg-muted">
            <input type="checkbox" className={checkbox} checked={draft.sections[sec.id].ids.includes(sub.id)}
              onChange={e=>assign([sec],e.target.checked)}/>Section {label(sec)}
          </label>)}</div>
      </PopoverDialog>
    </Popover>
  </PopoverTrigger>
}

function SubjectRow({ctx,sub,group,index}){
  const {draft,grade,section,edit,arrange,showSections,pin,expanded,expand}=ctx
  const [menu,setMenu]=useState(false)
  const input=useRef(null)
  const row=draft.sections[section.id], id=sub.id
  const assigned=row.ids.includes(id)
  const targets=draft.shared?grade.sections:[section]
  const parts=sub.parts.length>0
  const isOpen=expanded.includes(id)
  const update=fn=>edit(next=>fn(next.subjects[id]))
  function addPart(){
    update(s=>{
      const part=()=>({id:"part:"+crypto.randomUUID(),name:""})
      if(!s.parts.length) s.parts.push(part())
      s.parts.push(part())
    })
    expand(toggle(expanded,id,true))
  }
  function settings(item){
    return <>
      {!arrange && [["weekly","Lectures per week"],["max_daily","Maximum lectures per day"]].map(([key,title])=>
        <td key={key} className={cell+" text-center"}>
          {assigned && <Input inputMode="numeric" aria-label={title+" for "+item.name} placeholder="—"
            value={row.counts[item.id]?.[key] ?? ""}
            className="h-7 w-10 rounded-md border-border bg-background px-1 text-center text-xs tabular-nums text-foreground sm:w-12"
            onFocus={e=>e.currentTarget.select()}
            onClick={e=>e.currentTarget.select()}
            onChange={e=>{
              const text=e.target.value
              edit(next=>{
                for(const sec of targets){
                  const counts=next.sections[sec.id].counts
                  counts[item.id]={...counts[item.id],[key]:text}
                }
              },item.id+key)
            }}/>}
        </td>
      )}
      <td className={cell+" text-center"}>
        {assigned && <input className={checkbox} type="checkbox" aria-label={item.name+" can run alongside other subjects"}
          checked={row.parallel.includes(item.id)} onChange={e=>edit(next=>{
            for(const sec of targets){
              const dest=next.sections[sec.id]
              dest.parallel=toggle(dest.parallel,item.id,e.target.checked)
            }
          })}/>}
      </td>
      {!row.single && <td className={cell}>
        {assigned && <InlineField name={"Room for "+item.name} limit={16} placeholder={row.room||"Set room"}
          value={row.rooms[item.id]||""} update={v=>edit(next=>{next.sections[section.id].rooms[item.id]=v},item.id+"room")}/>}
      </td>}
    </>
  }
  function action(text,fn,destructive=false){
    return <Button size="sm" variant="ghost" className={"justify-start "+(destructive?"text-destructive":"")}
      onPress={()=>{setMenu(false);fn()}}>{text}</Button>
  }
  return <Fragment>
    <tr data-subject={id} className={"group "+(!assigned?"text-muted-foreground ":"")+(index%2?"bg-muted/35":"bg-card")+" hover:bg-primary/5"}>
      <td className={cell}>
        <div className="flex items-center">
          {arrange && <span draggable className="cursor-grab px-1" title={"Drag "+sub.name}
            onDragStart={e=>{
              e.dataTransfer.effectAllowed="move"
              e.dataTransfer.setData("application/x-school-subject",id)
              ctx.drag(id)
            }} onDragEnd={()=>ctx.drag("")}><GripVertical className="size-4"/></span>}
          {parts && <Button variant="ghost" size="icon-sm" aria-label={"Show parts of "+sub.name} aria-expanded={isOpen}
            onPress={()=>expand(toggle(expanded,id,!isOpen))}>{isOpen?<ChevronDown/>:<ChevronRight/>}</Button>}
          <InlineField wrap inputRef={input} name={"Subject name · "+sub.name} value={sub.name}
            update={v=>edit(next=>{next.subjects[id].name=v},id+"name")}/>
          {parts && !isOpen && <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{sub.parts.length} parts</span>}
          {showSections && <AssignSections {...{sub,grade,draft,edit,pin}}/>}
        </div>
      </td>
      {settings(sub)}
      <td className={cell+" text-right"}>
        {arrange?<div className="flex justify-end">
          {[-1,1].map(delta=><Button key={delta} variant="ghost" size="icon-sm" isDisabled={!group[index+delta]}
            aria-label={"Move "+sub.name+(delta<0?" up":" down")} onPress={()=>edit(next=>move(next,id,group[index+delta]))}>
            {delta<0?<ArrowUp/>:<ArrowDown/>}</Button>)}
        </div>:<PopoverTrigger isOpen={menu} onOpenChange={setMenu}>
          <Button variant="ghost" size="icon-sm" aria-label={"Actions for "+sub.name}
            className="text-muted-foreground focus-visible:opacity-100 aria-expanded:opacity-100 [@media(hover:hover)]:opacity-50 group-hover:opacity-100"><Ellipsis/></Button>
          <Popover className="rounded-xl"><PopoverDialog aria-label="Subject actions" className="min-w-48 gap-1 p-1">
            <Button size="sm" variant="ghost" className="justify-start" onPress={()=>{
              setMenu(false)
              requestAnimationFrame(()=>input.current?.focus())
            }}>Rename</Button>
            {sub.academic && assigned && action(parts?"Add part":"Split subject",addPart)}
            {parts && action("Recombine subject",()=>update(s=>{s.parts=[]}))}
            {!parts && action(sub.academic?"Move to Non-Academic":"Move to Academic",()=>update(s=>{s.academic=!s.academic}))}
            {assigned && action(draft.shared?"Remove from class":"Remove from section",()=>edit(next=>{
              for(const sec of targets){
                const dest=next.sections[sec.id]
                dest.ids=toggle(dest.ids,id,false)
              }
              if(id.startsWith("new:") && !owners(next,id).length){
                delete next.subjects[id]
                next.order=next.order.filter(k=>k!==id)
              }
            }),true)}
          </PopoverDialog></Popover>
        </PopoverTrigger>}
      </td>
    </tr>
    {isOpen && sub.parts.map((part,i)=><tr key={part.id} className="bg-muted/20">
      <td className={cell}><div className="ml-5 border-l pl-2">
        <InlineField wrap name={"Part "+(i+1)+" of "+sub.name} placeholder={"Part "+(i+1)} value={part.name}
          update={v=>edit(next=>{next.subjects[id].parts[i].name=v},part.id+"name")}/>
      </div></td>
      {settings(part)}
      <td className={cell+" text-right"}><Button variant="ghost" size="icon-sm" aria-label={"Remove part "+(i+1)+" of "+sub.name}
        onPress={()=>update(s=>{s.parts.splice(i,1)})}><X/></Button></td>
    </tr>)}
    {isOpen && parts && <tr><td colSpan={ctx.columns} className="border-b pl-10"><Button variant="link" size="sm" onPress={addPart}><Plus/>Add part</Button></td></tr>}
  </Fragment>
}

export function SubjectRows({draft,grade,section,edit,arrange,all,term,clearFilter}){
  const [pinned,pin]=useState("")
  const [collapsed,collapse]=useState([])
  const [expanded,expand]=useState([])
  const [dragged,drag]=useState("")
  const row=draft.sections[section.id]
  const showSections=!draft.shared && grade.sections.length>1
  const columns=(arrange?3:5)+Number(!row.single)
  const ctx={draft,grade,section,edit,arrange,showSections,pin,expanded,expand,columns,drag}
  const listed=draft.order.filter(id=>row.ids.includes(id) || pinned===id || ((all || arrange) && owners(draft,id).length))
  const groups=[true,false].map(academic=>({
    academic,ids:listed.filter(id=>draft.subjects[id].academic===academic),
  }))
  const width=columnNeeds(showSections,row.single)
  const source=arrange && draft.subjects[dragged]
  return <div className="min-h-0 flex-auto overflow-auto">
    <div className="flex flex-wrap gap-px bg-border">
      {groups.map(({academic,ids})=>{
        const name=academic?"Academic":"Non-Academic"
        const group=ids.filter(id=>!term || [draft.subjects[id],...draft.subjects[id].parts].some(s=>s.name.toLowerCase().includes(term)))
        const open=!collapsed.includes(academic) || !!term || arrange
        const eligible=source && (source.academic===academic || !source.parts.length)
        const compact=!ids.length && !arrange
        return <section key={String(academic)} aria-label={name}
          style={{flex:"1 0 0px",minWidth:"min(100%, "+width+"px)"}}
          className={"bg-card "+(eligible && source.academic!==academic?"ring-2 ring-inset ring-primary/50":"")}
          onDragOver={e=>{if(eligible){e.preventDefault();e.dataTransfer.dropEffect="move"}}}
          onDrop={e=>{
            if(!eligible || e.dataTransfer.getData("application/x-school-subject")!==dragged) return
            e.preventDefault()
            const target=e.target instanceof Element ? e.target.closest("tr[data-subject]")?.getAttribute("data-subject") : null
            edit(next=>placeSubject(next,dragged,academic,target))
            drag("")
          }}>
          <div className="flex min-h-9 border-b bg-muted text-xs items-center justify-between gap-1 px-1 sm:px-2">
            <button type="button" aria-expanded={open && !compact} disabled={!!term || arrange || compact}
              className="flex min-w-0 items-center gap-1 py-1.5 text-left text-[12px] font-semibold text-foreground enabled:hover:text-primary"
              onClick={()=>collapse(toggle(collapsed,academic,open))}>
              {!compact && (open?<ChevronDown className="size-4 shrink-0"/>:<ChevronRight className="size-4 shrink-0"/>)}
              {name}<span className="font-normal tabular-nums text-muted-foreground">{group.length}</span>
            </button>
            {!arrange && <SubjectPicker {...{academic,draft,section,edit}} onAdded={()=>{
              clearFilter()
              collapse(toggle(collapsed,academic,false))
            }}/>}
          </div>
          {open && !compact && <table aria-label={name} style={{minWidth:(arrange?220:282)+(showSections?48:0)+(row.single?0:80)}}
            className="w-full table-fixed border-separate border-spacing-0 text-left text-[13px]">
            <thead className="sticky top-0 z-10 bg-muted text-[11px] text-muted-foreground sm:text-xs">
              <tr>
                  <th scope="col" className="border-b px-3 py-1 text-left font-medium">Subject</th>
                  {!arrange && <>
                    <th scope="col" className="w-[54px] border-b py-1 text-center font-medium sm:w-[92px]">Lectures/<wbr/>Week</th>
                    <th scope="col" className="w-[46px] border-b text-center font-medium sm:w-[68px]">
                      <TooltipTrigger>
                        <button type="button" className="cursor-help underline decoration-dotted underline-offset-2">Max/<wbr/>Day</button>
                        <Tooltip className="text-left">Maximum number of lectures for this subject in one day.</Tooltip>
                      </TooltipTrigger>
                    </th>
                  </>}
                  <th scope="col" className="w-[48px] border-b text-center font-medium sm:w-[64px]">
                    <TooltipTrigger>
                      <button type="button" className="cursor-help underline decoration-dotted underline-offset-2">Parallel</button>
                      <Tooltip className="text-left">This subject can run alongside other subjects or be scheduled on its own.</Tooltip>
                    </TooltipTrigger>
                  </th>
                  {!row.single && <th scope="col" className="w-[76px] border-b px-3 font-medium sm:w-[84px]">Room</th>}
                  <th scope="col" className={(arrange?"w-[68px]":"w-[36px]")+" border-b"}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {open && group.map((id,index)=><SubjectRow key={id} ctx={ctx} sub={draft.subjects[id]} group={group} index={index}/>)}
              {open && !group.length && !compact && <tr><td colSpan={columns} className="p-5 text-center text-muted-foreground">
                {arrange?"Drop a subject here":"No matching subjects."}
              </td></tr>}
            </tbody>
          </table>}
        </section>
      })}
      {!listed.length && !arrange && <p className="w-full bg-card p-5 text-center text-muted-foreground">Add a subject to get started.</p>}
    </div>
  </div>
}
