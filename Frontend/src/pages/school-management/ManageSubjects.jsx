import { useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowDownUp, Copy, Maximize, Minimize, Search, Undo2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogTitle } from "@/components/ui/dialog"
import { schoolConfigService } from "@/api/schoolConfigService"
import { copyList, label, makeDraft, norm, references, review, toggle, unify, validate } from "./subjectDraft"
import { InlineField, selectStyle, SubjectRows } from "./SubjectRows"
import { subjectDialogWidth } from "./subjectLayout"

const check="size-4 cursor-pointer accent-primary"
const line="flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-4 py-2"
const option="flex items-center gap-2 text-[13px]"

export function ManageSubjects({classes,catalog,initialClass,initialSection,close}){
  const query=useQueryClient()
  const [target,select]=useState({grade:initialClass,section:initialSection})
  const {grade,section}=target
  const [history,setHistory]=useState(()=>[makeDraft(grade,catalog)])
  const base=history[0], draft=history.at(-1), row=draft.sections[section.id]
  const [full,expand]=useState(false)
  const [screen,show]=useState("grid")
  const [destination,setDestination]=useState(null)
  const [all,showAll]=useState(false)
  const [arrange,setArrange]=useState(false)
  const [search,filter]=useState("")
  const panel=useRef(null)
  const [searchHeight,setSearchHeight]=useState(0)
  const [source,pick]=useState("")
  const [replace,setReplace]=useState(false)
  const [error,fail]=useState("")
  const [saving,busy]=useState(false)
  const [editingField,setEditingField]=useState("")
  const editor=screen==="grid"
  const multiple=grade.sections.length>1
  const separate=multiple && !draft.shared
  const dialogWidth=subjectDialogWidth(base,section.id)
  const summary=review(grade,base,draft)
  const problem=validate(draft)
  const weeklyTotal=row.ids.flatMap(id=>references(draft.subjects[id])).reduce((total,id)=>{
    const count=Number(row.counts[id]?.weekly)
    return Number.isSafeInteger(count) && count>0 ? total+count : total
  },0)
  const term=norm(search)
  const dirty=summary.count>0
  const others=grade.sections.filter(s=>s.id!==section.id)
  useEffect(()=>{
    if(!dirty) return
    const guard=e=>{e.preventDefault();e.returnValue=true}
    window.addEventListener("beforeunload",guard)
    return ()=>window.removeEventListener("beforeunload",guard)
  },[dirty])
  function edit(fn,key=""){
    const next=structuredClone(draft)
    fn(next)
    if(JSON.stringify(next)===JSON.stringify(draft)) return
    const merge=key && key===editingField
    setEditingField(key)
    setHistory([...history.slice(0,merge?-1:history.length),next])
    fail("")
  }
  function reset(next){
    if(!next){close();return}
    const latest=classes.find(g=>g.id===next.grade.id)
    const selected=latest?.sections.find(s=>s.id===next.section.id)
    if(!selected){close();return}
    select({grade:latest,section:selected})
    setHistory([makeDraft(latest,catalog)])
    setEditingField("")
    show("grid");filter("");showAll(false);setArrange(false);fail("");setDestination(null)
  }
  function navigate(next){
    if(saving) return
    if(!dirty){reset(next);return}
    setDestination(next);show("leave")
  }
  function back(){
    if(saving) return
    if(editor) navigate(null)
    else {show("grid");setDestination(null)}
  }
  async function save(){
    if(saving || !dirty || problem) return
    if(summary.impact.length && screen!=="review"){show("review");return}
    busy(true);fail("")
    try{
      await schoolConfigService.saveSubjectDraft(grade.id,summary.payload)
      await Promise.all(["schoolConfig","schoolClasses","timetable"].map(key=>query.invalidateQueries({queryKey:[key]})))
      toast.success("Subjects saved for "+grade.name)
      if(destination){
        const latest=/** @type {{ classes: typeof classes, subjects: typeof catalog } | undefined} */ (query.getQueryData(["schoolConfig"]))
        const fresh=latest?.classes?.find(c=>c.id===destination.grade.id)
        const next=fresh?.sections.find(s=>s.id===destination.section.id)
        if(next){
          select({grade:fresh,section:next})
          setHistory([makeDraft(fresh,latest.subjects)])
          setEditingField("")
          show("grid");filter("");showAll(false);setArrange(false);setDestination(null)
          return
        }
      }
      close()
    }catch(err){fail(err.message || "Could not save. Your edits are still here.")}
    finally{busy(false)}
  }
  function sharing(value){
    if(!value){edit(next=>{next.shared=false});return}
    const distinct=new Set(Object.values(draft.sections).map(s=>JSON.stringify([[...s.ids].sort(),[...s.parallel].sort(),s.counts])))
    if(distinct.size===1) edit(next=>unify(next,""))
    else {pick(section.id);show("share")}
  }
  const editRoom=(fn,key="")=>edit(next=>fn(next.sections[section.id]),key)
  return <Dialog isOpen isDismissable={false} showCloseButton={false} isKeyboardDismissDisabled={saving}
    onOpenChange={v=>{if(!v)back()}}
    className={"gap-0 overflow-hidden p-0 "+(full?"w-screen max-w-none rounded-none sm:max-w-none":"w-[96vw] "+dialogWidth)}>
    <div ref={panel} className={"flex min-w-0 flex-col bg-card text-[13px] "+(full?"h-dvh":"max-h-[88dvh]")}
      style={!full && screen==="grid" && term && searchHeight?{height:searchHeight}:undefined}
      inert={saving || undefined} aria-busy={saving} onBlurCapture={()=>setEditingField("")}>
      <header className={line+" shrink-0"}>
        <DialogTitle>Manage Subjects</DialogTitle>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <select aria-label="Class" className={selectStyle} value={grade.id} disabled={!editor}
            onChange={e=>{const next=classes.find(g=>g.id===e.target.value);navigate({grade:next,section:next.sections[0]})}}>
            {classes.map(g=><option key={g.id} value={g.id} disabled={!g.sections.length}>{g.name}</option>)}
          </select>
          <select aria-label="Section" className={selectStyle} value={section.id} disabled={!editor || !multiple}
            onChange={e=>navigate({grade,section:grade.sections.find(s=>s.id===e.target.value)})}>
            {grade.sections.map(s=><option key={s.id} value={s.id}>Section {label(s)}</option>)}
          </select>
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={full?"Exit full screen":"Full screen"} onPress={()=>expand(!full)}>{full?<Minimize/>:<Maximize/>}</Button>
          <Button variant="ghost" size="icon-sm" aria-label="Close subject manager" isDisabled={saving} onPress={()=>navigate(null)}><X/></Button>
        </div>
      </header>
      {editor ? <>
        <div className="max-h-[35dvh] shrink-0 overflow-auto">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b px-4 py-1.5">
            {multiple && <label className={option} title="Subjects, lecture counts and Parallel apply to all sections. Rooms stay separate.">
              <input type="checkbox" className={check} checked={draft.shared}
                aria-description="Subjects, lecture counts and Parallel apply to all sections. Rooms stay separate."
                onChange={e=>sharing(e.target.checked)}/>Same subjects across sections
            </label>}
            <label className={option}><input className={check} type="checkbox" checked={row.single}
              onChange={e=>editRoom(s=>{s.single=e.target.checked})}/>Same room for all subjects</label>
            <label className="flex items-center gap-2 text-xs text-muted-foreground sm:ml-auto">Default room
              <span className="w-24 rounded-md bg-muted font-medium text-foreground"><InlineField name="Default room" limit={16}
                value={row.room} placeholder="Set room" update={v=>editRoom(s=>{s.room=v},"room")}/></span>
            </label>
            {!row.single && Object.entries(section.room_reviews||{}).map(([id,item])=>
              <label key={id} className={option+" w-full"}><input className={check} type="checkbox" checked={row.resolved.includes(id)}
                onChange={e=>editRoom(s=>{s.resolved=toggle(s.resolved,id,e.target.checked)})}/>
                Resolve room review for {item.name} · {item.labels?.join(" / ")}
              </label>)}
          </div>
          <div className={line}>
            {arrange?<span className="mr-auto flex-1 text-xs">Drag to reorder or move between categories. Changes apply school-wide. Recombine split subjects before moving them between categories.</span>:<>
              <div className="relative mr-auto min-w-0 flex-[1_1_210px] max-w-[260px]">
                <Search className="absolute left-2 top-2 size-4 text-muted-foreground"/>
                <input className="h-8 w-full rounded-lg bg-muted pl-8 pr-2 outline-offset-2" type="search"
                  aria-label="Search subjects" maxLength={100} placeholder="Search subjects…" value={search}
                  onChange={e=>{
                    if(!term) setSearchHeight(panel.current?.offsetHeight || 0)
                    filter(e.target.value)
                  }}/>
              </div>
                {separate && <label className={option}><input type="checkbox" className={check} checked={all}
                  onChange={e=>showAll(e.target.checked)}/>Show all class subjects</label>}
                {separate && <Button size="sm" variant="ghost" onPress={()=>{pick(others[0].id);setReplace(false);show("copy")}}><Copy/>Copy from</Button>}
            </>}
            <Button size="sm" variant="outline" onPress={()=>{setArrange(!arrange);filter("")}}><ArrowDownUp/>{arrange?"Done arranging":"Arrange"}</Button>
          </div>
        </div>
        <SubjectRows key={section.id} {...{grade,section,draft,edit,arrange,all,term}} clearFilter={()=>filter("")}/>
      </>:<div className="min-h-0 flex-auto space-y-4 overflow-y-auto p-5">
        {screen==="share" || screen==="copy"?<>
          <h3 className="text-base font-semibold">{screen==="share"?"Choose the shared list for "+grade.name:"Copy subjects to Section "+label(section)}</h3>
          <select aria-label="Subject source" className={selectStyle} value={source} onChange={e=>pick(e.target.value)}>
            {screen==="share" && <option value="">Merge all unique subjects</option>}
            {(screen==="share"?grade.sections:others).map(s=><option key={s.id} value={s.id}>Section {label(s)} · {draft.sections[s.id].ids.length} subjects</option>)}
          </select>
          {screen==="copy" && [false,true].map(value=><label key={String(value)} className={option}>
            <input type="radio" name="copy-mode" checked={replace===value} onChange={()=>setReplace(value)}/>
            {value?"Replace subject list":"Add missing subjects"}</label>)}
          <p>{screen==="share"?"All sections will share subjects, lecture counts and Parallel settings.":"Only subjects are copied."} Teachers and rooms stay with their sections. You can review removals before saving.</p>
        </>:<>
          <h3 className="text-base font-semibold">{screen==="review"?"Review changes":destination?"Save before switching?":"Unsaved changes"}</h3>
          {!!summary.impact.length && <p className="rounded-lg bg-amber-500/10 p-3">Names and categories apply school-wide. Removing subjects or changing split parts can remove teacher and room assignments.</p>}
          <ul className="divide-y">{[...summary.impact,...summary.changes].map((text,i)=><li key={i} className="py-2">{text}</li>)}</ul>
        </>}
      </div>}
      {(error || (editor && problem)) && <p role="alert" className="border-t px-4 py-2 text-destructive">{error||problem}</p>}
      <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t bg-background px-4 py-2">
        <span role="status" className="mr-auto text-xs text-muted-foreground">{row.ids.length} {row.ids.length===1?"subject":"subjects"} · {weeklyTotal} lectures/week · {dirty?summary.count+" unsaved "+(summary.count===1?"change":"changes"):"No changes"}</span>
        {editor?<><Button variant="ghost" size="sm" isDisabled={history.length===1 || saving} onPress={()=>{setHistory(history.slice(0,-1));fail("");setEditingField("")}}><Undo2/>Undo</Button>
          <Button variant="outline" isDisabled={saving} onPress={()=>navigate(null)}>Cancel</Button></>:
          <Button variant="outline" isDisabled={saving} onPress={back}>Back</Button>}
        {screen==="leave" && <Button variant="destructive" isDisabled={saving} onPress={()=>reset(destination)}>Discard changes</Button>}
        {screen==="copy"?<Button onPress={()=>{edit(next=>copyList(next,source,section.id,replace));back()}}>Copy subjects</Button>:
          screen==="share"?<Button onPress={()=>{edit(next=>unify(next,source));showAll(false);back()}}>Use shared list</Button>:
          <Button isDisabled={!dirty || !!problem || saving} onPress={save}>{saving?"Saving…":summary.impact.length && screen!=="review"?"Review changes":"Save changes"}</Button>}
      </footer>
      {saving && <div className="absolute inset-0 z-20 cursor-wait bg-background/30"/>}
    </div>
  </Dialog>
}
