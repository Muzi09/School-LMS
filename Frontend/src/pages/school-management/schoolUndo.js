import { toast } from "sonner"
import { schoolConfigService as api } from "@/api/schoolConfigService"
import client from "@/api/client"
import { allocations, teacherId } from "./schoolWorkspace"

export async function restoreChange(change) {
  const {sectionId,subjectId,before,after,room} = change
  const config = await api.getFullConfig()
  const grade = config.classes.find(c=>c.sections?.some(s=>s.id===sectionId))
  const section = grade?.sections.find(s=>s.id===sectionId)
  if (!section) throw new Error("This section no longer exists.")
  const sub = subjectId && allocations(grade,section).find(s=>s.id===subjectId)
  if (subjectId && !sub) throw new Error("This subject is no longer assigned.")
  const value = room ? (subjectId ? section.room_overrides?.[subjectId] : section.room_number)
    : (subjectId ? teacherId(sub) : section.class_teacher_id ?? section.class_teacher?.id)
  if ((value ?? null)!==(after ?? null)) throw new Error("This assignment changed again. Refresh to see the latest value.")
  if (room) {
    if (subjectId && section.single_room) throw new Error("This section now uses a single room.")
    return client.put("/school/sections/"+sectionId+(subjectId?"/subjects/"+subjectId:"")+"/room",{room_number:before || null})
  }
  return subjectId ? api.assignSectionSubjectTeacher(sectionId,subjectId,before) : api.assignClassTeacher(sectionId,before)
}

export function offerUndo(message,change,refresh) {
  let applied = false
  toast.success(message,{duration:9000,action:{label:"Undo",onClick:async()=>{
    if (applied) return
    applied = true
    try {
      const result = await restoreChange(change)
      if (result?.warning?.has_conflict) toast.warning(result.warning.details)
      toast.success("Previous assignment restored")
    } catch (e) { toast.error(e.message || "Could not undo this change.") }
    finally { await refresh() }
  }}})
}
