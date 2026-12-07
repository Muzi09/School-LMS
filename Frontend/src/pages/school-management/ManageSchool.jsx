import { sectionDisplayName } from "@/lib/sectionNames"
import { useState, useMemo } from "react"
import { useSearchParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  School,
  RefreshCw,
  BookOpen,
  AlertCircle,
  ArrowLeft,
  Sparkles,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/common/PageHeader"

import { schoolConfigService } from "@/api/schoolConfigService"
import { StructureOrderDialog } from "./StructureOrderDialog"
import { WingsBar } from "./WingsBar"
import { ClassSectionWorkspace } from "./ClassSectionWorkspace"
import {
  AddClassDialog,
  AddSectionDialog,
  AddWingDialog,
  SectionSubjectsDialog,
  ConfirmDeleteDialog,
  ChangeClassWingDialog,
  DeleteWingDialog,
  ManageWingClassesDialog,
  AssignClassTeacherDialog,
  UnifySubjectsDialog,
} from "./Dialogs"

/** @typedef {{ id: string, child_subjects?: SchoolSubject[] }} SchoolSubject */
/** @typedef {{ classes: { sections?: { id: string, subjects?: SchoolSubject[] }[] }[] }} SchoolConfig */

export function ManageSchool() {
  const queryClient = useQueryClient()
  const [isOrderOpen, setIsOrderOpen] = useState(false)

  // -------------------------------------------------------------
  // Data Fetching
  // -------------------------------------------------------------
  const {
    data: config,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["schoolConfig"],
    queryFn: () => schoolConfigService.getFullConfig(),
    staleTime: 30000,
  })

  // 1b. Fetch Eligible Staff / Teachers for Faculty Assignments
  const { data: teachers = [] } = useQuery({
    queryKey: ["schoolTeachers"],
    queryFn: () => schoolConfigService.getTeachers(),
    staleTime: 60000,
  })

  const classes = useMemo(() => config?.classes || [], [config?.classes])
  const wings = useMemo(() => config?.wings || [], [config?.wings])
  const subjects = useMemo(() => config?.subjects || [], [config?.subjects])

  // -------------------------------------------------------------
  // Selection State & Deep-link Target Handling
  // -------------------------------------------------------------
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const targetClassId = searchParams.get("classId")
  const targetSectionId = searchParams.get("sectionId")
  const targetSubjectId = searchParams.get("subjectId")

  const handleClearTarget = () => {
    const newParams = new URLSearchParams(searchParams)
    newParams.delete("highlight")
    setSearchParams(newParams, { replace: true })
  }

  const [selectedWingId, setSelectedWingId] = useState("all") // "all" | "unassigned" | wing.id

  const targetWingId = targetClassId ? classes.find((cls) => String(cls.id) === String(targetClassId))?.wing_id : null
  const [previousTargetWingId, setPreviousTargetWingId] = useState(targetWingId)
  if (targetWingId !== previousTargetWingId) {
    setPreviousTargetWingId(targetWingId)
    if (targetWingId && selectedWingId !== "all") setSelectedWingId(targetWingId)
  }

  // Filter classes based on selected wing
  const filteredClasses = useMemo(() => {
    if (selectedWingId === "all") return classes
    if (selectedWingId === "unassigned") {
      const assignedIds = new Set()
      wings.forEach((w) => (w.class_ids || []).forEach((cid) => assignedIds.add(cid)))
      return classes.filter((c) => !assignedIds.has(c.id))
    }
    const wing = wings.find((w) => w.id === selectedWingId)
    if (!wing) return classes
    const wingClassIdSet = new Set(wing.class_ids || [])
    return classes.filter((c) => wingClassIdSet.has(c.id))
  }, [classes, wings, selectedWingId])

  // -------------------------------------------------------------
  // Dialog Open States
  // -------------------------------------------------------------
  const [isAddClassOpen, setIsAddClassOpen] = useState(false)
  const [isAddSectionOpen, setIsAddSectionOpen] = useState(false)
  const [targetClassForSection, setTargetClassForSection] = useState(null)
  const [isAddWingOpen, setIsAddWingOpen] = useState(false)
  const [isSectionSubjectsOpen, setIsSectionSubjectsOpen] = useState(false)
  const [sectionSubjectTarget, setSectionSubjectTarget] = useState({ class: null, section: null })
  const [isChangeWingOpen, setIsChangeWingOpen] = useState(false)
  const [targetClassForWing, setTargetClassForWing] = useState(null)
  const [isManageWingClassesOpen, setIsManageWingClassesOpen] = useState(false)
  const [targetWingForClasses, setTargetWingForClasses] = useState(null)
  const [targetWingForDeletion, setTargetWingForDeletion] = useState(null)
  const [isAssignClassTeacherOpen, setIsAssignClassTeacherOpen] = useState(false)
  const [targetSectionForClassTeacher, setTargetSectionForClassTeacher] = useState({ class: null, section: null })
  const [unifyModalTargetClass, setUnifyModalTargetClass] = useState(null)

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

  const assignSectionSubjectsMutation = useMutation({
    mutationFn: (/** @type {{ classId: string, sectionId?: string, subjectIds: string[] }} */ { classId, sectionId, subjectIds }) =>
      schoolConfigService.assignSectionSubjects(classId, sectionId, subjectIds),
    onSuccess: async () => {
      await Promise.all(["schoolConfig", "timetable"].map(key => queryClient.invalidateQueries({ queryKey: [key] })))
      toast.success("Section subjects updated.")
    },
  })

  // 2b. Toggle Shared Subjects Mutation
  const toggleSharedMutation = useMutation({
    mutationFn: (/** @type {{ classId: string, sameForAllSections: boolean, sourceSectionId?: string, mergeAll?: boolean }} */ { classId, sameForAllSections, sourceSectionId, mergeAll }) =>
      schoolConfigService.toggleSharedSubjects(classId, {
        same_for_all_sections: sameForAllSections,
        source_section_id: sourceSectionId,
        merge_all: mergeAll,
      }),
    onSuccess: (data) => {
      invalidateConfig()
      toast.success(data?.message || "Class subject configuration updated.")
    },
    onError: (err) => {
      const msg = err.message || "Failed to update subject configuration."
      toast.error(msg)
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

  // 7. Class Teacher Assignment Mutation (Optimistic + Surgical Cache Update)
  const assignClassTeacherMutation = useMutation({
    mutationFn: (/** @type {{ sectionId: string, teacherId: string | null }} */ { sectionId, teacherId }) =>
      schoolConfigService.assignClassTeacher(sectionId, teacherId),
    onMutate: async ({ sectionId, teacherId }) => {
      await queryClient.cancelQueries({ queryKey: ["schoolConfig"] })
      const previousConfig = queryClient.getQueryData(["schoolConfig"])
      const assignedTeacher = teacherId
        ? teachers.find((t) => String(t.id) === String(teacherId)) || null
        : null

      queryClient.setQueryData(["schoolConfig"], (/** @type {SchoolConfig | undefined} */ old) => {
        if (!old || !old.classes) return old
        return {
          ...old,
          classes: old.classes.map((cls) => ({
            ...cls,
            sections: (cls.sections || []).map((sec) => {
              if (String(sec.id) !== String(sectionId)) return sec
              return {
                ...sec,
                class_teacher_id: teacherId || null,
                class_teacher: assignedTeacher,
              }
            }),
          })),
        }
      })

      return { previousConfig }
    },
    onError: (err, _, context) => {
      if (context?.previousConfig) {
        queryClient.setQueryData(["schoolConfig"], context.previousConfig)
      }
      const msg = err.message || "Failed to update class teacher."
      toast.error(msg)
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["schoolConfig"] })
      queryClient.invalidateQueries({ queryKey: ["timetable"] })
      toast.success(
        variables.teacherId
          ? "Class teacher assigned successfully."
          : "Class teacher unassigned successfully."
      )
    },
  })

  // 8. Section Subject Teacher Assignment Mutation (Optimistic + Surgical Cache Update)
  const assignSubjectTeacherMutation = useMutation({
    mutationFn: (/** @type {{ sectionId: string, subjectId: string, teacherId: string | null }} */ { sectionId, subjectId, teacherId }) =>
      schoolConfigService.assignSectionSubjectTeacher(sectionId, subjectId, teacherId),
    onMutate: async ({ sectionId, subjectId, teacherId }) => {
      await queryClient.cancelQueries({ queryKey: ["schoolConfig"] })
      const previousConfig = queryClient.getQueryData(["schoolConfig"])
      const assignedTeacher = teacherId
        ? teachers.find((t) => String(t.id) === String(teacherId)) || null
        : null

      queryClient.setQueryData(["schoolConfig"], (/** @type {SchoolConfig | undefined} */ old) => {
        if (!old || !old.classes) return old
        return {
          ...old,
          classes: old.classes.map((cls) => ({
            ...cls,
            sections: (cls.sections || []).map((sec) => {
              if (String(sec.id) !== String(sectionId)) return sec
              return {
                ...sec,
                subjects: (sec.subjects || []).map((sub) => {
                  if (String(sub.id) === String(subjectId)) {
                    return {
                      ...sub,
                      teacher_id: teacherId || null,
                      teacher: assignedTeacher,
                    }
                  }
                  if (sub.child_subjects && sub.child_subjects.length > 0) {
                    return {
                      ...sub,
                      child_subjects: sub.child_subjects.map((cs) => {
                        if (String(cs.id) === String(subjectId)) {
                          return {
                            ...cs,
                            teacher_id: teacherId || null,
                            teacher: assignedTeacher,
                          }
                        }
                        return cs
                      }),
                    }
                  }
                  return sub
                }),
              }
            }),
          })),
        }
      })

      return { previousConfig }
    },
    onError: (err, _, context) => {
      if (context?.previousConfig) {
        queryClient.setQueryData(["schoolConfig"], context.previousConfig)
      }
      const msg = err.message || "Failed to update subject teacher."
      toast.error(msg)
    },
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["schoolConfig"] })
      queryClient.invalidateQueries({ queryKey: ["timetable"] })
      if (data?.warning?.has_conflict) {
        toast.warning("Teacher Assigned with Schedule Conflict", {
          description: data.warning.details,
          duration: 7000,
        })
      } else {
        toast.success(
          variables.teacherId
            ? "Subject teacher assigned successfully."
            : "Subject teacher unassigned successfully."
        )
      }
    },
  })

  // -------------------------------------------------------------
  // Handlers for UI Subcomponents
  // -------------------------------------------------------------

  // Class Teacher & Faculty Handlers
  const handleOpenAssignClassTeacher = (schoolClass, section) => {
    setTargetSectionForClassTeacher({ class: schoolClass, section })
    setIsAssignClassTeacherOpen(true)
  }

  const handleSaveClassTeacher = (sectionId, teacherId) => {
    assignClassTeacherMutation.mutate({ sectionId, teacherId })
    setIsAssignClassTeacherOpen(false)
  }

  const handleAssignSubjectTeacher = (sectionId, subjectId, teacherId) => {
    assignSubjectTeacherMutation.mutate({ sectionId, subjectId, teacherId })
  }

  // Class Actions
  const handleOpenAddClass = () => {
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

  const handleManageSubjectsForSection = (cls, sec) => {
    setSectionSubjectTarget({ class: cls, section: sec })
    setIsSectionSubjectsOpen(true)
  }

  const handleToggleSameForAllSections = (schoolClass) => {
    const isCurrentlyShared = schoolClass.same_for_all_sections !== false

    if (isCurrentlyShared) {
      // Switching from Shared -> Section-specific (OFF)
      toggleSharedMutation.mutate({
        classId: schoolClass.id,
        sameForAllSections: false,
      })
    } else {
      // Switching from Section-specific -> Shared (ON)
      const sections = schoolClass.sections || []
      if (sections.length <= 1) {
        // 0 or 1 section: no conflict, toggle directly
        toggleSharedMutation.mutate({
          classId: schoolClass.id,
          sameForAllSections: true,
        })
        return
      }

      // Check if all sections have identical subject lists
      const firstSecSubIds = (sections[0]?.subjects || [])
        .map((s) => s.id)
        .sort()
        .join(",")

      const allIdentical = sections.every((sec) => {
        const secSubIds = (sec?.subjects || [])
          .map((s) => s.id)
          .sort()
          .join(",")
        return secSubIds === firstSecSubIds &&
          [...(sec.parallel_subject_ids || [])].sort().join(",") ===
          [...(sections[0].parallel_subject_ids || [])].sort().join(",")
      })

      if (allIdentical) {
        toggleSharedMutation.mutate({
          classId: schoolClass.id,
          sameForAllSections: true,
        })
      } else {
        // Sections differ: prompt user with unify dialog
        setUnifyModalTargetClass(schoolClass)
      }
    }
  }

  const handleConfirmUnify = async (params) => {
    try {
      await toggleSharedMutation.mutateAsync(params)
      setUnifyModalTargetClass(null)
    } catch {
      // Handled by onError in mutation
    }
  }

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
  if (isLoading) {
    return (
      <div className="space-y-6 animate-in fade-in-0 duration-200 pb-12">
        {/* Header Skeleton */}
        <div className="bg-card p-5 sm:p-6 rounded-2xl border border-border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="size-11 rounded-xl bg-muted animate-pulse" />
            <div className="space-y-2">
              <div className="h-6 w-48 bg-muted rounded animate-pulse" />
              <div className="h-4 w-72 bg-muted/60 rounded animate-pulse" />
            </div>
          </div>
          <div className="h-9 w-28 bg-muted rounded-xl animate-pulse" />
        </div>

        {/* Wings Bar Skeleton */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-card border border-border animate-pulse shadow-xs"
            />
          ))}
        </div>

        {/* Class Section Workspace Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 h-96 rounded-2xl bg-card border border-border animate-pulse shadow-xs" />
          <div className="lg:col-span-8 h-96 rounded-2xl bg-card border border-border animate-pulse shadow-xs" />
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------
  // Error State
  // -------------------------------------------------------------
  if (isError) {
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
    <div className="space-y-6 animate-in fade-in-0 duration-200 pb-12">
      {/* 1. Common Application Page Header */}
      <PageHeader
        icon={School}
        title="Manage School"
        description="Manage your school's academic structure, classes, sections, wings, and teacher assignments."
        onRefresh={() => refetch()}
        isRefreshing={isFetching}
        beforeCreateActions={
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={() => setIsOrderOpen(true)}
            className="h-9 px-4 text-sm font-medium shadow-2xs"
          >
            Set display order
          </Button>
        }
        onCreate={handleOpenAddClass}
        createLabel="Add Class"
      />
      {config?.completion && <section aria-label="School completion" className="rounded-lg border p-4">
        <h2 className="font-semibold">Manage School completion · {config.completion.percent}%</h2>
        <p>{config.completion.complete} of {config.completion.total} requirements complete</p>
        {config.completion.issues.length > 0 && <details><summary>Show missing assignments</summary>
          <ul className="list-disc pl-5">{config.completion.issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul>
        </details>}
      </section>}

      {/* Return to timetable banner if redirected from timetable */}
      {targetSubjectId && (
        <div className="flex items-center justify-between gap-3 p-3 px-4 rounded-xl bg-primary/10 border border-primary/20 text-xs shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="size-4 text-primary shrink-0 animate-pulse" />
            <span className="font-semibold text-foreground truncate">
              Assign a teacher for the highlighted subject below. Once assigned, hit Back to return to Timetable.
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => navigate(-1)}
            className="font-bold text-xs h-7 gap-1.5 shrink-0 bg-background hover:bg-muted"
          >
            <ArrowLeft className="size-3" />
            <span>Back to Timetable</span>
          </Button>
        </div>
      )}

      {/* 2. Top Bar: Wings Navigation & Class Overview */}
      <div className="space-y-2">
        <WingsBar
          wings={wings}
          classes={classes}
          selectedWingId={selectedWingId}
          onSelectWing={(wid) => setSelectedWingId(wid)}
          onAddWing={handleOpenAddWing}
          onUpdateWing={handleUpdateWing}
          onDeleteWing={handleDeleteWing}
          onOpenChangeWing={handleOpenChangeWing}
          onOpenManageClasses={handleOpenManageWingClasses}
        />
      </div>

      {/* 3. Section A: Classes & Sections Workspace */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-primary" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Classes & Sections Workspace
            </h2>
          </div>
          {filteredClasses.length > 0 && (
            <span className="text-xs text-muted-foreground font-medium">
              Showing {filteredClasses.length} of {classes.length} Classes
            </span>
          )}
        </div>

        <ClassSectionWorkspace
          classes={filteredClasses}
          wings={wings}
          teachers={teachers}
          onAddClass={handleOpenAddClass}
          onRenameClass={handleRenameClass}
          onDeleteClass={handleDeleteClass}
          onOpenChangeWing={handleOpenChangeWing}
          onAddSection={handleOpenAddSection}
          onRenameSection={handleRenameSection}
          onDeleteSection={handleDeleteSection}
          onManageSubjectsForSection={handleManageSubjectsForSection}
          onAssignClassTeacher={handleOpenAssignClassTeacher}
          onAssignSubjectTeacher={handleAssignSubjectTeacher}
          onToggleSameForAllSections={handleToggleSameForAllSections}
          targetSectionId={targetSectionId}
          targetSubjectId={targetSubjectId}
          onClearTarget={handleClearTarget}
        />
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. Modals & Dialogs                                           */}
      {/* ------------------------------------------------------------- */}

      <StructureOrderDialog
        open={isOrderOpen}
        onOpenChange={setIsOrderOpen}
        wings={wings}
        classes={classes}
      />

      {/* Add Class Dialog */}
      <AddClassDialog
        isOpen={isAddClassOpen}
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
          createSectionMutation.mutate({ classId, payload })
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

      {/* Manage Section Subjects Dialog */}
      <SectionSubjectsDialog
        isOpen={isSectionSubjectsOpen}
        onClose={() => {
          setIsSectionSubjectsOpen(false)
          setSectionSubjectTarget({ class: null, section: null })
        }}
        targetClass={
          classes.find((c) => c.id === sectionSubjectTarget.class?.id) || sectionSubjectTarget.class
        }
        targetSection={
          classes
            .find((c) => c.id === sectionSubjectTarget.class?.id)
            ?.sections?.find((s) => s.id === sectionSubjectTarget.section?.id) || sectionSubjectTarget.section
        }
        allSubjects={subjects}
        onSaveAssignments={(classId, sectionId, subjectIds) =>
          assignSectionSubjectsMutation.mutateAsync({ classId, sectionId, subjectIds })}
        onSubjectSplitChange={() => {
          invalidateConfig()
        }}
      />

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

      {/* Assign Class Teacher Dialog */}
      <AssignClassTeacherDialog
        isOpen={isAssignClassTeacherOpen}
        onClose={() => {
          setIsAssignClassTeacherOpen(false)
          setTargetSectionForClassTeacher({ class: null, section: null })
        }}
        targetClass={targetSectionForClassTeacher.class}
        targetSection={targetSectionForClassTeacher.section}
        teachers={teachers}
        onAssignTeacher={handleSaveClassTeacher}
        isPending={assignClassTeacherMutation.isPending}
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

      {/* Unify Subjects Dialog */}
      <UnifySubjectsDialog
        isOpen={Boolean(unifyModalTargetClass)}
        onClose={() => setUnifyModalTargetClass(null)}
        targetClass={unifyModalTargetClass}
        onConfirmUnify={handleConfirmUnify}
        isPending={toggleSharedMutation.isPending}
      />
    </div>
  )
}
