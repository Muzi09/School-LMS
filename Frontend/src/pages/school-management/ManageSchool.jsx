import { PageHeader } from "@/components/common/PageHeader"
import { Users } from "lucide-react"
import { TeachersView } from "./TeachersView"
import { AssignmentReview } from "./AssignmentReview"
import { sectionDisplayName } from "@/lib/sectionNames"
import { conflicts, duties, linkLessons, recordChange } from "./teacherOps"
import { changesFor, stillValid } from "./assignmentTools"
import { applyChanges } from "./bulkChanges"
import { reviewReason } from "./teacherDuties"
import { useAuth } from "@/context/authState"
import { hasPermission, Permission } from "@/lib/permissions"
import api from "@/api/client"
import { useState, useMemo, useEffect, useRef } from "react"
import { useSearchParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  Settings2, CheckCircle2,
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  ChevronDown, Maximize, Minimize, Table2,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { PopoverTrigger, Popover, PopoverDialog } from "@/components/ui/popover"
import { ReviewPanel } from "./SchoolTables"
import { useSchoolLayout } from "./useSchoolLayout"
import { ManageSubjects } from "./ManageSubjects"
import { allocations, schoolChecks, teacherId, teacherStats } from "./schoolWorkspace"

import { MissingAssignments } from "./MissingAssignments"
import { Input } from "@/components/ui/input"
import { JumpToRail } from "../timetable/components/JumpToRail"
import { filterClasses } from "./filterClasses"

import { schoolConfigService } from "@/api/schoolConfigService"
import { SchoolSetup } from "./SchoolSetup"
import { WingsBar } from "./WingsBar"
import { ClassSectionWorkspace } from "./ClassSectionWorkspace"
import {
  AddClassDialog,
  AddSectionDialog,
  AddWingDialog,
  ConfirmDeleteDialog,
  ChangeClassWingDialog,
  DeleteWingDialog,
  ManageWingClassesDialog,
} from "./Dialogs"


// Leave editors and open pickers in control of their current record.
const canRefresh = () => !document.querySelector('[role="dialog"],[role="listbox"],[role="menu"]')
const refreshPolicy = {refetchOnWindowFocus:canRefresh, refetchOnReconnect:canRefresh}

export function ManageSchool() {
  const queryClient = useQueryClient()
  const [setup, setSetup] = useState(false)

  // -------------------------------------------------------------
  // Data Fetching
  // -------------------------------------------------------------
  const {
    data: config,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["schoolConfig"],
    queryFn: () => schoolConfigService.getFullConfig(),
    ...refreshPolicy,
    staleTime: 30000,
  })

  // 1b. Fetch Eligible Staff / Teachers for Faculty Assignments
  const { data: teachers = [], isError: teacherError, refetch: reloadTeachers, isLoading: loadingTeachers } = useQuery({
    queryKey: ["schoolTeachers"],
    queryFn: () => schoolConfigService.getTeachers(),
    ...refreshPolicy,
    staleTime: 60000,
  })

  useEffect(()=>{
    const timer = window.setInterval(()=>{
      if (document.visibilityState!=="visible" || !navigator.onLine || !canRefresh()) return
      refetch({cancelRefetch:false})
      reloadTeachers({cancelRefetch:false})
    },60000)
    return ()=>window.clearInterval(timer)
  },[refetch,reloadTeachers])

  const classes = useMemo(() => config?.classes || [], [config?.classes])
  const wings = useMemo(() => config?.wings || [], [config?.wings])
  const subjects = useMemo(() => config?.subjects || [], [config?.subjects])

  // -------------------------------------------------------------
  // Selection State & Deep-link Target Handling
  // -------------------------------------------------------------
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { layout, save, view, full, expand, search, filter:setSearch, root } = useSchoolLayout(searchParams, !!config)
  const [pendingOnly, filterPending] = useState(false)
  const [assignment,setAssignment] = useState(null)
  const [clipboard,copy] = useState([])
  const [revision,setRevision] = useState(0)
  const classView = view==="Matrix"
  const [jump,setJump] = useState(null)
  const [savedCell, markSaved] = useState("")
  useEffect(()=>{
    if (!savedCell) return
    const timer = setTimeout(()=>markSaved(""),1800)
    return ()=>clearTimeout(timer)
  },[savedCell])
  const [review, setReview] = useState(false)
  const [filling, setFilling] = useState(false)
  const [selecting,setSelecting]=useState(false)
  const [history,setHistory]=useState({undo:[],redo:[]})
  const [savingDuty,setSavingDuty]=useState(false)
  const dutyLock=useRef(false)
  const {user}=useAuth()
  const allowed=hasPermission(user,Permission.VIEW_TIMETABLE)
  const timetable=useQuery({queryKey:["timetable","published",user.school_id],
    queryFn:()=>api.get("/timetable/published"),enabled:allowed,retry:false})
  const published=allowed && !timetable.isError && timetable.data?.published ? timetable.data.slots : null
  const slots=useMemo(()=>linkLessons(published,classes),[published,classes])
  async function saveDuty(cells,next) {
    if(dutyLock.current) return false
    const changes=changesFor(cells.map(c=>({...c,next})),teachers,wings)
    if(!changes.length) return true
    const change=changes[0]
    if(changes.length>1 || (next && change.previous) || change.blocked) {
      setAssignment({changes,title:changes.length===1?"Replace teacher":"Review assignments"})
      return true
    }
    dutyLock.current=true
    setSavingDuty(true)
    try {
      const [fresh,staff,schedule]=await Promise.all([
        schoolConfigService.getFullConfig(), schoolConfigService.getTeachers(),
        change.subjectId && allowed ? timetable.refetch() : null
      ])
      if(!stillValid(changes,fresh,staff)){
        toast.error("Assignment or eligibility changed. Check the refreshed section.")
        return false
      }
      const latest=schedule?.isSuccess && schedule.data?.published===false ? [] :
        schedule?.isSuccess ? linkLessons(schedule.data?.slots,fresh.classes) : null
      if(reviewReason(change,latest)) {
        setAssignment({changes,title:next?"Review assignment":"Review unassignment"})
        return true
      }
      const result=await applyChanges(schoolConfigService,changes,()=>{})
      if(result.failures.length) {
        toast.error(result.failures[0].message)
        return false
      }
      setHistory(h=>recordChange(h,changes))
      toast.success(change.label+(next?" assigned":" unassigned"),{
        duration:8000,action:{label:"Undo",onClick:()=>saveDuty([{...cells[0],subject:{
          ...cells[0].subject,teacher_id:next,teacher:teachers.find(t=>t.id===next)
        }}],change.previous)}
      })
      for(const warning of result.warnings) toast.warning(warning)
      return true
    } catch(error) {
      toast.error(error.message || "Could not verify this change. Try again.")
      return false
    } finally {
      await Promise.all([invalidateConfig(),queryClient.invalidateQueries({queryKey:["schoolTeachers"]})])
      dutyLock.current=false
      setSavingDuty(false)
    }
  }
  function remember(change) {
    const cell=duties(classes,true).find(c=>c.section.id===change.sectionId && c.subject.id===(change.subjectId??null))
    if(!cell || change.before===change.teacherId) return
    const subject={...cell.subject,teacher_id:change.before,teacher:teachers.find(t=>t.id===change.before)}
    const saved=changesFor([{...cell,subject,next:change.teacherId}],teachers,wings)
    setHistory(h=>recordChange(h,saved))
    toast.success("Teacher updated")
  }
  const replay=action=>history[action].length ? ()=>setAssignment({
    title:action==="undo"?"Undo assignments":"Redo assignments",action,changes:history[action].at(-1)
  }) : undefined
  const verified = !teacherError && !loadingTeachers && !isError
  const checks = useMemo(() => schoolChecks(classes,verified ? teachers : null,wings,config?.completion?.issues),
    [classes,verified,teachers,wings,config])
  const stats = useMemo(() => teacherStats(classes),[classes])
  const pending = [...checks.values()].flat()
  const missingTeacher = pending.find(item=>item.sub && !teacherId(item.sub))
  const missingLists = pending.filter(item => item.kind === "Missing subjects").length
  const completion = config?.completion
  const percent = completion && missingLists && completion.total ?
    Math.floor(100 * completion.complete / (completion.total + missingLists)) : completion?.percent
  const targetClassId = searchParams.get("classId") || (searchParams.has("sectionId") ? null : layout.classId)
  const targetSectionId = searchParams.get("sectionId")
  const targetSubjectId = searchParams.get("subjectId")

  const handleClearTarget = () => {
    const newParams = new URLSearchParams(searchParams)
    newParams.delete("highlight")
    setSearchParams(newParams, { replace: true })
  }

  const requestedWing = searchParams.get("wing") || (searchParams.has("classId") || targetSectionId ? "all" : String(layout.wing))
  const assigned = new Set(wings.flatMap(w => w.class_ids || []))
  const unassigned = classes.filter(c => !assigned.has(c.id))
  const wing = wings.find(w => String(w.id) === requestedWing)
  const selectedWingId = wing?.id ?? (requestedWing === "unassigned" && unassigned.length ? "unassigned" : "all")
  const scoped = wing ? classes.filter(c => wing.class_ids?.includes(c.id))
    : selectedWingId === "unassigned" ? unassigned : classes
  const filteredClasses = filterClasses(scoped, search).filter(c=>!pendingOnly || checks.get(c.id)?.length)
  const active = filteredClasses.find(c => String(c.id) === targetClassId)
    || filteredClasses.find(c => c.sections?.some(s => String(s.id) === targetSectionId))
    || filteredClasses[0]

  // The workspace for the destination class must mount before its section can be focused.
  useEffect(()=>{
    if (!jump || jump.gradeId!==active?.id) return
    const target = document.getElementById("school-section-"+jump.id)
    if (!target) return
    target.focus({preventScroll:true})
    target.scrollIntoView?.({block:"nearest",inline:"center"})
  },[jump,active?.id,view])

  const selectClass = (id, scope = selectedWingId, nextView = view, issue = null) => {
    setJump(null)
    setReview(false)
    save({ classId:id, wing:scope, view:nextView })
    const params = new URLSearchParams(searchParams)
    for (const key of ["highlight", "classId", "sectionId", "subjectId", "wing"]) params.delete(key)
    if (issue?.sub) {
      params.set("sectionId", issue.section.id)
      params.set("subjectId", issue.sub.id)
      params.set("highlight","true")
      params.set("source","review")
    } else params.delete("source")
    if (id != null) params.set("classId", String(id))
    if (scope !== "all") params.set("wing", String(scope))
    setSearchParams(params, { replace: true })
  }
  const setSelectedWingId = id => {
    setSearch("")
    selectClass(null, id)
  }
  const go = issue => {
    const { grade, section, kind } = issue
    setSearch("")
    filterPending(false)
    selectClass(grade.id,"all","Matrix",issue)
    if (kind === "Class teachers") setJump({gradeId:grade.id,id:section.id,openTeacher:true})
    if (kind === "Sections") handleOpenAddSection(grade)
    if (kind === "Missing subjects") handleManageSubjectsForSection(grade,section)
  }

  // -------------------------------------------------------------
  // Dialog Open States
  // -------------------------------------------------------------
  const [isAddClassOpen, setIsAddClassOpen] = useState(false)
  const [isAddSectionOpen, setIsAddSectionOpen] = useState(false)
  const [targetClassForSection, setTargetClassForSection] = useState(null)
  const [isAddWingOpen, setIsAddWingOpen] = useState(false)
  const [subjectEditor, openSubjects] = useState(null)
  const [isChangeWingOpen, setIsChangeWingOpen] = useState(false)
  const [targetClassForWing, setTargetClassForWing] = useState(null)
  const [isManageWingClassesOpen, setIsManageWingClassesOpen] = useState(false)
  const [targetWingForClasses, setTargetWingForClasses] = useState(null)
  const [targetWingForDeletion, setTargetWingForDeletion] = useState(null)
  // Generic Confirmation Dialog
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: "",
    description: "",
    confirmLabel: "Delete",
    onConfirm: () => {},
    isLoading: false,
  })

  // -------------------------------------------------------------
  // Mutations & Query Invalidation
  // -------------------------------------------------------------
  const invalidateConfig = () => {
    return Promise.all(
      ["schoolConfig", "schoolClasses", "timetable"].map(key => queryClient.invalidateQueries({ queryKey: [key] })),
    )
  }

  // 1. Class Mutations
  const createClassMutation = useMutation({
    mutationFn: (/** @type {Record<string, unknown>} */ payload) => schoolConfigService.createClass(payload),
    onSuccess: (data) => {
      invalidateConfig()
      setIsAddClassOpen(false)
      setSearch("")
      filterPending(false)
      selectClass(data?.id, "all", "Matrix")
      toast.success(`Class '${data?.name}' created successfully.`)
    },
    onError: (err) => {
      toast.error(err.message || "Failed to create class.")
    },
  })

  const updateClassMutation = useMutation({
    mutationFn: (/** @type {{ classId: string, payload: Record<string, unknown> }} */ { classId, payload }) => schoolConfigService.updateClass(classId, payload),
    onSuccess: () => {
      invalidateConfig()
      toast.success("Class updated successfully.")
    },
    onError: (err) => {
      toast.error(err.message || "Failed to update class.")
    },
  })

  const deleteClassMutation = useMutation({
    mutationFn: (/** @type {string} */ classId) => schoolConfigService.deleteClass(classId),
    onSuccess: () => {
      invalidateConfig()
      toast.success("Class deleted successfully.")
    },
    onError: (err) => {
      toast.error(err.message || "Failed to delete class.")
    },
  })

  // 2. Section Mutations
  const createSectionMutation = useMutation({
    mutationFn: (/** @type {{ classId: string, payload: Record<string, unknown> }} */ { classId, payload }) => schoolConfigService.createSection(classId, payload),
    onSuccess: () => {
      invalidateConfig()
      toast.success("Section added successfully.")
    },
    onError: (err) => {
      toast.error(err.message || "Failed to add section.")
    },
  })

  const updateSectionMutation = useMutation({
    mutationFn: (/** @type {{ sectionId: string, payload: Record<string, unknown> }} */ { sectionId, payload }) => schoolConfigService.updateSection(sectionId, payload),
    onSuccess: () => {
      invalidateConfig()
      toast.success("Section renamed successfully.")
    },
    onError: (err) => {
      toast.error(err.message || "Failed to rename section.")
    },
  })

  const deleteSectionMutation = useMutation({
    mutationFn: (/** @type {string} */ sectionId) => schoolConfigService.deleteSection(sectionId),
    onSuccess: () => {
      invalidateConfig()
      toast.success("Section deleted successfully.")
    },
    onError: (err) => {
      toast.error(err.message || "Failed to delete section.")
    },
  })

  // 3. Wing Mutations
  const createWingMutation = useMutation({
    mutationFn: (/** @type {Record<string, unknown>} */ payload) => schoolConfigService.createWing(payload),
    onSuccess: (data) => {
      invalidateConfig()
      if (data?.id) setSelectedWingId(data.id)
      toast.success(`Wing '${data?.name}' created successfully.`)
    },
    onError: (err) => {
      toast.error(err.message || "Failed to create wing.")
    },
  })

  const updateWingMutation = useMutation({
    mutationFn: (/** @type {{ wingId: string, payload: Record<string, unknown> }} */ { wingId, payload }) => schoolConfigService.updateWing(wingId, payload),
    onSuccess: () => {
      invalidateConfig()
      toast.success("Wing updated successfully.")
    },
    onError: (err) => {
      toast.error(err.message || "Failed to update wing.")
    },
  })

  const deleteWingMutation = useMutation({
    mutationFn: (/** @type {{ wingId: string, destinationWingId?: string | null }} */ { wingId, destinationWingId }) =>
      schoolConfigService.deleteWing(wingId, destinationWingId),
    onSuccess: (data) => {
      invalidateConfig()
      setSelectedWingId("all")
      setTargetWingForDeletion(null)
      toast.success(data?.message || "Wing deleted.")
    },
    onError: (err) => {
      toast.error(err.message || "Failed to delete wing.")
    },
  })

  // Keep the selected class stable until the server confirms the change.
  const assignClassTeacherMutation = useMutation({
    mutationFn: (/** @type {{sectionId:string, teacherId:string|null, before:string|null}} */ change) =>
      schoolConfigService.assignClassTeacher(change.sectionId, change.teacherId),
    onError: err => toast.error(err.message || "Could not save class teacher."),
    onSuccess: async (_, change) => {
      await invalidateConfig()
      remember(change)
    },
  })

  const assignSubjectTeacherMutation = useMutation({
    mutationFn: (/** @type {{sectionId:string,subjectId:string,teacherId:string|null,before:string|null}} */ change) =>
      schoolConfigService.assignSectionSubjectTeacher(change.sectionId, change.subjectId, change.teacherId),
    onError: err => toast.error(err.message || "Could not save subject teacher."),
    onSuccess: async (data, change) => {
      await invalidateConfig()
      markSaved(change.sectionId+"/"+change.subjectId)
      if (data?.warning?.has_conflict) toast.warning("Timetable conflict", {description:data.warning.details,duration:9000})
      remember(change)
    },
  })

  // Handlers for UI Subcomponents
  // -------------------------------------------------------------

  // Class Teacher & Faculty Handlers
  const handleSaveClassTeacher = (section, teacherId) => {
    const before = section.class_teacher_id ?? section.class_teacher?.id ?? null
    if (assignClassTeacherMutation.isPending || before===teacherId) return
    assignClassTeacherMutation.mutate({sectionId:section.id,teacherId,before})
  }

  const handleAssignSubjectTeacher = (sectionId, subjectId, teacherId) => {
    const section = active.sections.find(s => s.id === sectionId)
    const sub = allocations(active,section).find(s => s.id === subjectId)
    const previous = sub.teacher_id || sub.teacher?.id
    if (previous === teacherId) return
    const change = { sectionId, subjectId, teacherId, before:previous ?? null }
    const changes=changesFor([{grade:active,section,subject:sub,key:sectionId+"/"+subjectId,next:teacherId}],teachers,wings)
    if (!previous && !conflicts(slots,changes).length) return assignSubjectTeacherMutation.mutate(change)
    setAssignment({changes})
  }

  // Class Actions
  const handleOpenAddClass = () => {
    createClassMutation.reset()
    setIsAddClassOpen(true)
  }

  const handleRenameClass = (clsId, newName) => {
    updateClassMutation.mutate({ classId: clsId, payload: { name: newName } })
  }

  const handleDeleteClass = (cls) => {
    const sourceWing = wings.find((wing) => (wing.class_ids || []).includes(cls.id))
    const deletesWing = sourceWing?.class_ids?.length === 1
    setConfirmDialog({
      isOpen: true,
      title: `Delete ${cls.name}?`,
      description: deletesWing
        ? `'${cls.name}' is the last class in '${sourceWing.name}'. Deleting it will also delete that empty wing. Any enrolled students or active timetable entries will prevent deletion.`
        : `Are you sure you want to delete '${cls.name}' and its sections? This action cannot be undone. Any enrolled students or active timetable entries will prevent deletion.`,
      confirmLabel: deletesWing ? "Delete Class & Wing" : "Delete Class",
      isLoading: false,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isLoading: true }))
        try {
          await deleteClassMutation.mutateAsync(cls.id)
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
        } catch {
          setConfirmDialog((prev) => ({ ...prev, isLoading: false }))
        }
      },
    })
  }

  // Section Actions
  const handleOpenAddSection = (cls) => {
    setTargetClassForSection(cls)
    setIsAddSectionOpen(true)
  }

  const handleRenameSection = (clsId, secId, newName) => {
    updateSectionMutation.mutate({ sectionId: secId, payload: { name: newName } })
  }

  const handleDeleteSection = (clsId, sec) => {
    setConfirmDialog({
      isOpen: true,
      title: `Delete ${sectionDisplayName(sec.name)}?`,
      description: `Are you sure you want to delete '${sectionDisplayName(sec.name)}'? Active students or timetable entries assigned to this section will prevent deletion.`,
      confirmLabel: "Delete Section",
      isLoading: false,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isLoading: true }))
        try {
          await deleteSectionMutation.mutateAsync(sec.id)
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
        } catch {
          setConfirmDialog((prev) => ({ ...prev, isLoading: false }))
        }
      },
    })
  }

  const handleManageSubjectsForSection = (initialClass, initialSection) =>
    openSubjects({ initialClass, initialSection })

  // Wing Actions
  const handleOpenAddWing = () => {
    setIsAddWingOpen(true)
  }

  const handleUpdateWing = (wingId, payload) => {
    updateWingMutation.mutate({ wingId, payload })
  }

  const handleDeleteWing = (wing) => {
    setTargetWingForDeletion(wing)
  }

  const handleConfirmDeleteWing = async (wingId, destinationWingId) => {
    try {
      await deleteWingMutation.mutateAsync({ wingId, destinationWingId })
    } catch {
      // The mutation displays the API error and keeps the dialog open.
    }
  }

  // Wing Reassignment / Class Association Actions
  const handleOpenChangeWing = (cls) => {
    setTargetClassForWing(cls)
    setIsChangeWingOpen(true)
  }

  const handleSaveWingAssignment = (clsId, wingId) => {
    updateClassMutation.mutate({
      classId: clsId,
      payload: { wing_id: wingId, update_wing: true },
    })
  }

  const handleOpenManageWingClasses = (wing) => {
    setTargetWingForClasses(wing)
    setIsManageWingClassesOpen(true)
  }

  const handleSaveWingClasses = (wingId, classIds) => {
    updateWingMutation.mutate({
      wingId,
      payload: { class_ids: classIds },
    })
  }



  // -------------------------------------------------------------
  // Loading State
  // -------------------------------------------------------------
  if (isLoading) return <p role="status" className="p-4">Loading school structure…</p>
  if (isError && !config) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-2xl border border-destructive/40 bg-card text-center space-y-4 shadow-sm">
          <div className="size-12 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
            <AlertCircle className="size-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-foreground">Failed to Load School Configuration</h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {error?.message || "An unexpected error occurred while fetching school configuration."}
            </p>
          </div>
          <Button
            onClick={() => refetch()}
            size="sm"
            className="font-semibold text-xs cursor-pointer gap-2"
          >
            <RefreshCw className="size-3.5" /> Retry Loading
          </Button>
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------
  // Main Render
  // -------------------------------------------------------------
  return (
    <div ref={root} className={"@container/school min-w-0 space-y-2 pb-20! [overflow-wrap:anywhere] [&_button]:min-h-[26px] [&_button]:cursor-pointer " +
      (full ? "fixed inset-0 z-40 overflow-auto bg-background workspacePage" : "")}>
      <PageHeader title="Manage School" context={
        <PopoverTrigger isOpen={review} onOpenChange={setReview}>
          <Button variant="ghost" className="h-auto max-w-full flex-wrap gap-1 px-2 text-[13px]" aria-label="School setup progress">
            {pending.length ? <AlertCircle className="text-amber-600"/> : verified && percent===100 ? <CheckCircle2 className="text-emerald-600"/> : null}
            {percent!=null && <span>{percent}% complete</span>}
            {(pending.length>0 || percent==null) && <span>{percent!=null?" · ":""}{pending.length} pending</span>}
            <ChevronDown/>
          </Button>
          <Popover placement="bottom start" className="w-80 max-w-[92vw] p-3">
            <PopoverDialog aria-label="School setup progress" className="gap-2">
              <h2 className="text-sm font-semibold">School setup progress</h2>
              {percent!=null && <progress className="h-1.5 w-full accent-primary" aria-label="Completion" max="100" value={percent}/>}
              {missingTeacher && <Button size="sm" variant="outline" isDisabled={!verified || assignSubjectTeacherMutation.isPending}
                onPress={()=>{setReview(false);setFilling(true)}}>
                Fill missing assignments
              </Button>}
              <ReviewPanel issues={pending} onGo={go}/>
              {classView && <label className="flex min-h-9 cursor-pointer items-center gap-2 border-t pt-2 text-[13px]">
                <input type="checkbox" checked={pendingOnly} onChange={e=>{filterPending(e.target.checked);setReview(false)}} className="size-4 accent-primary"/>
                Show pending only
              </label>}
            </PopoverDialog>
          </Popover>
        </PopoverTrigger>
      }>
        <div className="ml-auto flex max-w-full flex-wrap items-center gap-1">
        <div role="group" aria-label="Workspace view" className="flex max-w-full flex-wrap rounded-xl border bg-card p-px">
          {["Matrix","Teachers"].map((name,i) => {
            const Icon = [Table2,Users][i]
            return <Button key={name} variant={view===name?"secondary":"ghost"} aria-pressed={view===name}
              className="rounded-lg px-2 text-[13px]" onPress={()=>selectClass(active?.id,selectedWingId,name)}>
              <Icon/>{name}
            </Button>
          })}
        </div>
          {!full && <Button variant="outline" onPress={()=>setSetup(true)}><Settings2/>School setup</Button>}
          <Button variant="ghost" size="icon" title={full?"Exit full screen":"Full screen"} aria-label={full?"Exit full screen":"Full screen"}
            onPress={()=>expand(!full)}>{full?<Minimize/>:<Maximize/>}</Button>
        </div>
      </PageHeader>
      {isError && <p role="alert">Showing the last saved school structure. Could not refresh.
        <Button variant="outline" onPress={()=>refetch()}>Retry</Button></p>}
      {teacherError && <p role="alert">Could not load eligible teachers. <Button variant="outline" onPress={() => reloadTeachers()}>Retry</Button></p>}
      {targetSubjectId && searchParams.get("source") !== "review" && <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-primary/10 p-2">
        <span>Assign a teacher to the highlighted subject.</span>
        <Button variant="outline" onPress={() => navigate(-1)}><ArrowLeft/>Back to Timetable</Button>
      </div>}
      <div className="flex min-w-0 flex-wrap items-center gap-2 border-y py-1.5">
        {!full && <WingsBar wings={wings} classes={classes} selectedWingId={selectedWingId}
          onSelectWing={setSelectedWingId}/>}
        {classView && pendingOnly && <Button variant="secondary" size="sm" aria-label="Clear pending filter"
          onPress={()=>filterPending(false)}>Pending only ×</Button>}
        {classView && <Input aria-label="Search classes" type="search" className="max-w-80 flex-[1_1_180px]"
          value={search} onChange={e=>setSearch(e.target.value)} placeholder="Class, teacher, subject or room"/>}
      </div>
      <div className="min-w-0">
        {view==="Teachers" ? <TeachersView classes={classes} teachers={teachers} scope={selectedWingId} wings={wings}
          unavailable={!verified || assignSubjectTeacherMutation.isPending} save={saveDuty}
          busy={savingDuty} slots={slots} allowed={allowed} timetable={timetable}/> :
        !active && pendingOnly ? <div role="status" className="space-y-2 p-6 text-center">
          <p>No pending assignments in this view.</p>
          <Button variant="outline" onPress={()=>filterPending(false)}>Show all</Button>
        </div> : !active && search.trim() ? <div role="status" className="space-y-3 py-8 text-center">
          <p>No matching classes in this view.</p>
          <Button variant="outline" onPress={() => setSearch("")}>Clear search</Button>
        </div> :
        <ClassSectionWorkspace key={active?.id}
          workspace={{ openClassTeacher:jump?.openTeacher?jump.id:null,clearClassTeacher:()=>setJump(null),savingClassTeacher:assignClassTeacherMutation.isPending,
            selecting:setSelecting,undo:replay("undo"),redo:replay("redo"),review:setAssignment, clipboard, copy, revision, saving:assignSubjectTeacherMutation.isPending,
            pendingOnly, issues:checks.get(active?.id)||[], savedCell }}
          stats={stats}
          classes={active ? [active] : []}
          teachersUnavailable={!verified || assignSubjectTeacherMutation.isPending}
          wings={wings}
          teachers={teachers}
          onAddClass={handleOpenAddClass}
          onAddSection={handleOpenAddSection}
          onManageSubjectsForSection={handleManageSubjectsForSection}
          onAssignClassTeacher={handleSaveClassTeacher}
          onAssignSubjectTeacher={handleAssignSubjectTeacher}
          targetSectionId={targetSectionId}
          targetSubjectId={searchParams.has("highlight") ? targetSubjectId : null}
          onClearTarget={handleClearTarget}
        />}
      </div>
      {classView && !selecting && <JumpToRail activeClassId={active?.id} classes={pendingOnly
        ? filteredClasses.map(c=>({...c,sections:c.sections?.filter(s=>checks.get(c.id)?.some(i=>i.section?.id===s.id))}))
        : filteredClasses}
        onJumpToClass={grade=>selectClass(grade.id)}
        onJumpToSection={(grade,section)=>{selectClass(grade.id); setJump({gradeId:grade.id,id:section.id})}}
        onTop={()=>{
          root.current?.querySelector("[data-school-scroll]")?.scrollTo({top:0})
          if (full) root.current?.scrollTo({top:0})
          else root.current?.scrollIntoView({block:"start"})
        }}/>}


      {/* ------------------------------------------------------------- */}
      {/* 4. Modals & Dialogs                                           */}
      {/* ------------------------------------------------------------- */}

      {assignment && <AssignmentReview request={assignment} slots={allowed && timetable.isSuccess && timetable.data?.published===false?[]:slots} stats={stats} teachers={teachers} wings={wings}
        close={()=>setAssignment(null)} complete={saved=>{setHistory(h=>recordChange(h,saved,assignment.action));if (saved.length) setRevision(r=>r+1)}}/>}

      {filling && <MissingAssignments classes={classes} teachers={teachers} wings={wings}
        stats={stats} close={()=>setFilling(false)} review={request=>{setFilling(false);setAssignment(request)}}/>}
      {setup && <SchoolSetup classes={classes} wings={wings} active={active} close={()=>setSetup(false)}
        suspended={isAddClassOpen || isAddWingOpen || isAddSectionOpen || isChangeWingOpen ||
          isManageWingClassesOpen || !!targetWingForDeletion || confirmDialog.isOpen}
        wingActions={{add:handleOpenAddWing,manage:handleOpenManageWingClasses,remove:handleDeleteWing,
          rename:(item,name)=>handleUpdateWing(item.id,{name})}}
        classActions={{add:handleOpenAddClass,move:handleOpenChangeWing,remove:handleDeleteClass,
          rename:(item,name)=>handleRenameClass(item.id,name)}}
        sectionActions={{add:handleOpenAddSection,remove:(item,grade)=>handleDeleteSection(grade.id,item),
          rename:(item,name,grade)=>handleRenameSection(grade.id,item.id,name)}}/>}

      {/* Add Class Dialog */}
      <AddClassDialog
        isOpen={isAddClassOpen}
        initialWingId={wing?.id}
        pending={createClassMutation.isPending}
        error={createClassMutation.error?.message}
        onClose={() => setIsAddClassOpen(false)}
        wings={wings}
        onAddClass={(payload) => createClassMutation.mutate(payload)}
      />

      {/* Add Section Dialog */}
      <AddSectionDialog
        isOpen={isAddSectionOpen}
        onClose={() => {
          setIsAddSectionOpen(false)
          setTargetClassForSection(null)
        }}
        targetClass={targetClassForSection}
        onAddSection={(classId, payload) =>
          createSectionMutation.mutateAsync({ classId, payload })
        }
      />

      {/* Add Wing Dialog */}
      <AddWingDialog
        isOpen={isAddWingOpen}
        onClose={() => setIsAddWingOpen(false)}
        classes={classes}
        wings={wings}
        onAddWing={(payload) => createWingMutation.mutate(payload)}
      />

      {subjectEditor && <ManageSubjects {...subjectEditor} classes={classes} catalog={subjects} close={() => openSubjects(null)} />}

      {/* Change Class Wing Dialog */}
      <ChangeClassWingDialog
        isOpen={isChangeWingOpen}
        onClose={() => {
          setIsChangeWingOpen(false)
          setTargetClassForWing(null)
        }}
        targetClass={targetClassForWing}
        wings={wings}
        onSaveWingAssignment={handleSaveWingAssignment}
      />

      <DeleteWingDialog
        isOpen={Boolean(targetWingForDeletion)}
        onClose={() => setTargetWingForDeletion(null)}
        targetWing={targetWingForDeletion}
        wings={wings}
        onConfirm={handleConfirmDeleteWing}
        isPending={deleteWingMutation.isPending}
      />

      {/* Manage Wing Classes Dialog */}
      <ManageWingClassesDialog
        isOpen={isManageWingClassesOpen}
        onClose={() => {
          setIsManageWingClassesOpen(false)
          setTargetWingForClasses(null)
        }}
        targetWing={targetWingForClasses}
        classes={classes}
        wings={wings}
        onSaveWingClasses={handleSaveWingClasses}
      />

      {/* Generic Confirmation Modal */}
      <ConfirmDeleteDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        description={confirmDialog.description}
        confirmLabel={confirmDialog.confirmLabel}
        isLoading={confirmDialog.isLoading}
      />

    </div>
  )
}
