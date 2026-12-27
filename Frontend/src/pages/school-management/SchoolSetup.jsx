import { useState, useRef, useEffect } from "react"
import { Layers, GraduationCap, Columns3, ListOrdered, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogTitle } from "@/components/ui/dialog"
import { sectionDisplayName } from "@/lib/sectionNames"
import { InlineEditInput } from "./InlineEditInput"
import { Actions } from "./SchoolTables"
import { StructureOrder } from "./StructureOrderDialog"

const tabs = [
  {name:"Wings",icon:Layers},
  {name:"Classes",icon:GraduationCap},
  {name:"Sections",icon:Columns3},
  {name:"Arrange",icon:ListOrdered},
]

export function SchoolSetup({ classes, wings, active, suspended, close, wingActions, classActions, sectionActions }) {
  const [tab,select]=useState(classes.length?"Wings":"Classes")
  const [classId,choose]=useState(active?.id)
  const [editing,edit]=useState(null)
  const grade=classes.find(c=>String(c.id)===String(classId)) || classes[0]
  const currentWing=wings.find(w=>w.id===grade?.wing_id || w.class_ids?.includes(grade?.id))
  const highlighted=tab==="Wings" ? currentWing?.id : tab==="Classes" ? grade?.id : null
  const currentRow=useRef(null)
  useEffect(()=>{
    if (!suspended) currentRow.current?.scrollIntoView?.({block:"nearest"})
  },[tab,highlighted,suspended])
  const sections=tab==="Sections"
  const wingTab=tab==="Wings"
  const kind=sections?"section":wingTab?"wing":"class"
  const items=sections ? grade?.sections || [] : wingTab ? wings : classes
  const handlers=sections ? sectionActions : wingTab ? wingActions : classActions
  const label=item=>sections ? sectionDisplayName(item.name) : item.name
  const changeTab=name=>{edit(null);select(name)}

  function rename(item) {
    const name=sections ? sectionDisplayName(editing.name) : editing.name.trim()
    if (!name) return
    if (sections && items.some(other=>other.id!==item.id && label(other).toLowerCase()===name.toLowerCase())) {
      edit({...editing,error:"This section already exists in "+grade.name+"."})
      return
    }
    if (name!==label(item)) handlers.rename(item,name,grade)
    edit(null)
  }

  // Keep the selected setup tab while an existing task dialog takes its place.
  if (suspended) return null
  return <Dialog isOpen onOpenChange={open=>{if (!open) close()}}
    className="max-h-[90dvh] gap-4 overflow-auto p-4 sm:max-w-3xl sm:p-5">
    <DialogTitle>School setup</DialogTitle>
    <div className="grid min-w-0 gap-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-5">
      <nav aria-label="School setup" className="flex flex-wrap content-start gap-1 border-b pb-3 sm:flex-col sm:border-r sm:border-b-0 sm:pr-3">
        {tabs.map(({name,icon:Icon})=><Button key={name} variant="ghost" aria-pressed={name===tab}
          className="justify-start px-2 text-[13px] aria-pressed:bg-primary/10 aria-pressed:text-primary sm:w-full"
          onPress={()=>changeTab(name)}><Icon/>{name}</Button>)}
      </nav>
      <section className="min-h-56 min-w-0 space-y-3 [overflow-wrap:anywhere]" aria-label={tab}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto font-semibold">{tab}</h3>
          {tab!=="Arrange" && <Button size="sm" isDisabled={!classes.length && tab!=="Classes"}
            onPress={()=>handlers.add(grade)}><Plus/>Add {kind}</Button>}
        </div>
        {tab==="Arrange" ? <StructureOrder classes={classes} wings={wings} initialClass={grade?.id} initialWing={currentWing?.id}/> : <>
          {sections && grade && <label className="flex items-center gap-2 text-sm">Class
            <select className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-2" value={grade.id}
              onChange={e=>{edit(null);choose(e.target.value)}}>
              {classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>}
          {!classes.length && tab!=="Classes" ? <Button variant="link" onPress={()=>changeTab("Classes")}>Add a class first</Button> :
            !items.length && <p className="text-muted-foreground">No {tab.toLowerCase()} yet.</p>}
          <div className="max-h-[55dvh] divide-y overflow-auto">
            {items.map(item=>{
              const title=label(item)
              const count=wingTab ? item.class_ids?.length || 0 : item.sections?.length || 0
              const detail=sections ? (item.room_number ? "Room "+item.room_number : "") :
                wingTab ? count+(count===1?" class":" classes") :
                (wings.find(w=>w.class_ids?.includes(item.id))?.name || "No wing")+" · "+count+(count===1?" section":" sections")
              const actions=wingTab ? [["Manage classes",()=>wingActions.manage(item)]] :
                sections ? [] : [["Change wing",()=>classActions.move(item)],["Manage sections",()=>{choose(item.id);changeTab("Sections")}]]
              const current=item.id===highlighted
              return <div key={item.id} ref={current?currentRow:null} aria-current={current?"true":undefined}
                className="flex min-h-12 items-center gap-2 px-2 py-1 aria-[current=true]:bg-primary/10 aria-[current=true]:text-primary">
                {current && <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true"/>}
                {editing?.id===item.id ? <div className="min-w-0 flex-1">
                  <InlineEditInput value={editing.name} placeholder={"New "+kind+" name"} disableSave={!editing.name.trim()}
                    onChange={name=>edit({id:item.id,name})} onSave={()=>rename(item)} onCancel={()=>edit(null)}/>
                  {editing.error && <p role="alert" className="text-destructive">{editing.error}</p>}
                </div> : <>
                  <span className="min-w-0 flex-1 font-medium">{title}</span>
                  <span className="max-w-[46%] text-right text-xs text-muted-foreground">{detail}</span>
                  <Actions label={title+" actions"} actions={[...actions,["Rename "+kind,()=>edit({id:item.id,name:title})]]}
                    remove={["Delete "+kind,()=>handlers.remove(item,grade)]}/>
                </>}
              </div>
            })}
          </div>
        </>}
      </section>
    </div>
  </Dialog>
}
