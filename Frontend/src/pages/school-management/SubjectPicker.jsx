import { useEffect, useId, useRef, useState } from "react"
import { Check, Plus, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverDialog, PopoverTrigger } from "@/components/ui/popover"
import { label, norm, owners, toggle } from "./subjectDraft"

function SubjectOptions({academic,draft,section,edit,onAdded}){
  const [query,search]=useState("")
  const [recent,setRecent]=useState([])
  const [active,highlight]=useState("")
  const [creating,setCreating]=useState(false)
  const [notice,announce]=useState("")
  const input=useRef(null)
  const listId=useId()
  useEffect(()=>{
    // Move focus into search after the popover's focus scope has mounted.
    const frame=requestAnimationFrame(()=>input.current?.focus({preventScroll:true}))
    return ()=>cancelAnimationFrame(frame)
  },[])
  const term=norm(query)
  const name=query.trim().replace(/\s+/g," ")
  const current=draft.sections[section.id].ids
  const matches=draft.order.map(id=>draft.subjects[id]).filter(sub=>norm(sub.name).includes(term))
  const exact=term && matches.find(sub=>norm(sub.name)===term)
  const other=exact && exact.academic!==academic
  const options=matches.filter(sub=>sub.academic===academic &&
    (term || !current.includes(sub.id) || recent.includes(sub.id)))
    .map(sub=>({id:sub.id,name:sub.name,added:current.includes(sub.id),disabled:current.includes(sub.id) && !recent.includes(sub.id)}))
  const createId="create"
  const canCreate=!!term && !exact
  const enabled=options.filter(o=>!o.disabled).map(o=>o.id)
  if(canCreate) enabled.push(createId)
  const selected=enabled.includes(active)?active:
    exact?(enabled.includes(exact.id)?exact.id:""):
    creating && canCreate?createId:term?enabled.find(id=>!recent.includes(id)) || "":""
  const optionId=id=>listId+"-"+id

  function choose(key){
    if(!enabled.includes(key)) return
    const create=key===createId
    const id=create?"new:"+crypto.randomUUID():key
    const remove=recent.includes(id)
    const text=create?name:draft.subjects[id].name
    edit(next=>{
      if(create){
        next.subjects[id]={id,name:text,academic,parts:[]}
        next.order.push(id)
      }
      const targets=next.shared?Object.values(next.sections):[next.sections[section.id]]
      for(const dest of targets) dest.ids=toggle(dest.ids,id,!remove)
      if(remove && id.startsWith("new:") && !owners(next,id).length){
        delete next.subjects[id]
        next.order=next.order.filter(ref=>ref!==id)
      }
    })
    setRecent(toggle(recent,id,!remove))
    announce(remove?"Addition undone for "+text:"Added "+text)
    search("");highlight("");setCreating(false)
    if(!remove) onAdded()
    input.current?.focus({preventScroll:true})
  }

  function keys(e){
    if(e.nativeEvent.isComposing) return
    if(e.key==="Enter"){
      e.preventDefault()
      if(selected) choose(selected)
    }else if(["ArrowDown","ArrowUp"].includes(e.key) && enabled.length){
      e.preventDefault()
      const delta=e.key==="ArrowDown"?1:-1
      const index=selected?enabled.indexOf(selected):delta===1?-1:0
      const id=enabled[(index+delta+enabled.length)%enabled.length]
      highlight(id)
      document.getElementById(optionId(id))?.scrollIntoView?.({block:"nearest"})
    }
  }
  const rowClass=id=>"flex min-h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-muted disabled:cursor-default disabled:text-muted-foreground "+
    (selected===id?"bg-primary/10 text-primary":"")
  return <div className="flex max-h-[min(320px,60dvh)] min-h-0 flex-col">
    <div className="relative shrink-0 border-b p-2">
      <Search className="pointer-events-none absolute left-4 top-4 size-4 text-muted-foreground"/>
      <input ref={input} type="text" role="combobox" aria-label="Search available subjects"
        aria-autocomplete="list" aria-expanded="true" aria-controls={listId} aria-activedescendant={selected?optionId(selected):undefined}
        autoComplete="off" maxLength={100} placeholder={creating?"New subject name":"Search subjects…"}
        className="h-8 w-full rounded-md bg-muted pl-8 pr-2 text-[13px] focus-visible:outline-primary"
        value={query} onChange={e=>{search(e.target.value);highlight("");announce("")}} onKeyDown={keys}/>
    </div>
    <div id={listId} role="listbox" aria-label="Available subjects" aria-multiselectable="true" className="min-h-0 overflow-y-auto p-1">
      {options.map(o=><button key={o.id} id={optionId(o.id)} type="button" role="option" tabIndex={-1}
        aria-label={o.added?o.name+" Added":o.name}
        aria-selected={o.added} aria-disabled={o.disabled} disabled={o.disabled} className={rowClass(o.id)}
        title={o.added && !o.disabled?"Undo this addition":undefined}
        onMouseDown={e=>e.preventDefault()} onClick={()=>choose(o.id)}>
        <span className="min-w-0 flex-1 break-words">{o.name}</span>
        {o.added && <span className="flex items-center gap-1 text-[12px]"><Check className="size-4"/>Added</span>}
      </button>)}
      {canCreate && <button type="button" id={optionId(createId)} role="option" aria-selected={false} tabIndex={-1}
        className={rowClass(createId)+" border-t font-medium text-primary"} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(createId)}>
        <Plus className="size-4 shrink-0"/><span className="min-w-0 break-words">Create “{name}”</span>
      </button>}
    </div>
    {other && <p role="status" className="px-3 pb-3 text-[13px]">{exact.name} already exists in {exact.academic?"Academic":"Non-Academic"}.</p>}
    {!term && !options.length && <p className="px-3 pb-2 text-[13px] text-muted-foreground">No more subjects to add in this category.</p>}
    {!term && !creating && <button type="button" className="flex shrink-0 items-center gap-2 border-t px-3 py-2 text-[13px] font-medium text-primary hover:bg-muted"
      onClick={()=>{setCreating(true);input.current?.focus()}}><Plus className="size-4"/>Create new subject</button>}
    <span className="sr-only" role="status">{notice}</span>
  </div>
}

export function SubjectPicker({academic,draft,section,edit,onAdded}){
  const name=academic?"academic":"non-academic"
  const scope=draft.shared?"all sections":"Section "+label(section)
  return <PopoverTrigger>
    <Button variant="ghost" size="sm" aria-label={"Add "+name+" subject"} title={"Add to "+scope}
      className="h-7 shrink-0 gap-0.5 px-1.5 text-[12px] font-medium text-primary"><Plus className="size-3.5"/>Add</Button>
    <Popover placement="bottom start" offset={4} className="w-[300px] max-w-[92vw] overflow-hidden rounded-xl">
      <PopoverDialog aria-label={"Add "+name+" subject to "+scope}>
        <SubjectOptions {...{academic,draft,section,edit,onAdded}}/>
      </PopoverDialog>
    </Popover>
  </PopoverTrigger>
}
