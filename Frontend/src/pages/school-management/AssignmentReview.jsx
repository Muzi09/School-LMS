import { useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Dialog, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { schoolConfigService as api } from "@/api/schoolConfigService"
import { applyChanges } from "./bulkChanges"
import { changesFor, stillValid } from "./assignmentTools"
import { conflicts, suggestions } from "./teacherOps"
import { teacherId } from "./schoolWorkspace"
import { reviewReason } from "./teacherDuties"

export function AssignmentReview({ request, teachers, wings, stats, slots, close, complete }) {
  const cache=useQueryClient()
  const lock=useRef(false)
  const [search,find]=useState("")
  const [choice,choose]=useState(null)
  const [progress,setProgress]=useState(null)
  const [error,setError]=useState("")
  const [report,finish]=useState(null)
  const busy=progress!==null
  const choosing=request.pick && !choice
  const options=choosing?suggestions(teachers,request.cells,wings,stats).filter(t=>t.name.toLowerCase().includes(search.trim().toLowerCase())):[]
  const changes=request.changes ?? (choosing ? [] : changesFor(choice ? request.cells.map(c=>({...c,next:choice.id})) : request.cells,teachers,wings))
  const warnings=conflicts(slots,changes)
  const blocked=changes.some(c=>c.blocked)
  async function apply() {
    if (lock.current || blocked || !changes.length) return
    lock.current=true
    setError("")
    setProgress(0)
    try {
      const [config,staff]=await Promise.all([api.getFullConfig(),api.getTeachers()])
      if (!stillValid(changes,config,staff)) {
        setError("Assignments or eligibility changed. Close this review and select the updated cells again.")
        return
      }
      const result=await applyChanges(api,changes,setProgress)
      finish(result)
      complete(changes.filter(c=>!result.failures.some(f=>f.key===c.key)))
    } catch (e) {
      setError((e.message || "Could not verify the selection. Please try again."))
    } finally {
      await Promise.all(["schoolConfig","schoolTeachers","timetable"].map(key=>cache.invalidateQueries({queryKey:[key]})))
      lock.current=false
      setProgress(null)
    }
  }
  return <Dialog isOpen isDismissable={false} showCloseButton={!busy} isKeyboardDismissDisabled={busy}
    onOpenChange={open=>{if(!open&&!busy)close()}} className="gap-3 sm:max-w-xl">
    <DialogTitle>{report?"Save results":choosing?"Choose a teacher":request.title || "Review assignments"}</DialogTitle>
    <div className="max-h-[58dvh] space-y-2 overflow-auto p-1 text-[14px] [overflow-wrap:anywhere]">
      {report ? <>
        <p role="status">{report.saved} saved · {report.failures.length} failed</p>
        {report.failures.map(f=><p key={f.key} className="text-destructive">{f.message}</p>)}
        {report.warnings.map((w,i)=><p key={i}>Timetable conflict · {w}</p>)}
      </> : choosing ? <>
        <Input type="search" autoFocus aria-label="Find eligible teacher" value={search} onChange={e=>find(e.target.value)} placeholder="Search eligible teachers"/>
        {!options.length && <p>No eligible teachers match this selection.</p>}
        {options.map(t=><Button key={t.id} variant="ghost" isDisabled={request.cells.every(c=>teacherId(c.subject)===t.id)}
          className="flex h-auto min-h-10 w-full justify-start text-left whitespace-normal" onPress={()=>choose(t)}>
          {t.name}<span className="ml-auto text-xs font-normal tabular-nums text-muted-foreground">{t.assignments}<span className="sr-only"> assignments</span></span>
        </Button>)}
      </> : <>
        {warnings.map(w=><p key={w} className="text-destructive">Possible timetable conflict · {w}</p>)}
        {!changes.length ? <p>All selected cells already have this assignment.</p> :
        <p>{changes.length} {changes.length===1?"change":"changes"} · Saved individually, including linked timetable lessons.</p>}
        {changes.map(c=><div key={c.key} className="border-t py-2">
          <strong>{c.label}</strong><p>{c.before} → {c.after}</p>
          {reviewReason(c,slots) && <p className="text-[13px] text-amber-800 dark:text-amber-300">{reviewReason(c,slots)}</p>}
          {c.mismatch && <p className="text-destructive">Different subject from the copied cell</p>}
          {c.blocked && <p className="text-destructive">Teacher unavailable for this wing</p>}
        </div>)}
      </>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
    </div>
    <div className="flex flex-wrap justify-end gap-2">
      {!report && choice && <Button variant="ghost" isDisabled={busy} onPress={()=>choose(null)}>Back</Button>}
      <Button variant="outline" isDisabled={busy} onPress={close}>{report?"Done":"Cancel"}</Button>
      {!choosing && !report && <Button isDisabled={busy||blocked||!changes.length} onPress={apply}>
        {busy?"Saving "+progress+" / "+changes.length:"Apply changes"}
      </Button>}
    </div>
  </Dialog>
}
