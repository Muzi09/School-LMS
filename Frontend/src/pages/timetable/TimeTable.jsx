import { useState, useMemo, useEffect } from "react"
import { useSearchParams } from "react-router-dom"
import {
  RefreshCw,
  Clock,
  AlertCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/context/authState"
import { Permission, hasPermission } from "@/lib/permissions"
import {
  useTimetables,
  useActiveTimetable,
  useActivateTimetable,
  useTimetablePublishDiff,
  useClassWiseTimetable,
} from "@/hooks/useTimetable"

import { PublishedTimetable } from "./components/PublishedTimetable"
import { TimetableHeader } from "./components/TimetableHeader"
import { TimetableTitle } from "./components/PerspectiveSelector"
import { ClassWiseGridView } from "./components/ClassWiseGridView"
import { TeacherWiseGridView } from "./components/TeacherWiseGridView"
import { ExportTimetableModal } from "./components/ExportTimetableModal"
import { PrintTimetableModal } from "./components/PrintTimetableModal"
import { PublishTimetableModal } from "./components/PublishTimetableModal"
import { LecturePlannerDialog } from "./components/LecturePlannerDialog"
import { BellScheduleSetupModal } from "./components/BellScheduleSetupModal"
import { getBellEditorSnapshotApi } from "@/api/timetableService"
import { CreateTimetableModal } from "./components/CreateTimetableModal"
import { toast } from "sonner"

export function TimeTable() {
  const [params, setParams] = useSearchParams()
  const { user } = useAuth()
  if (params.get("mode") === "draft" && hasPermission(user, Permission.MANAGE_TIMETABLE)) {
    return <TimetableEditor />
  }
  return <PublishedTimetable params={params} setParams={setParams} user={user} />
}

function TimetableEditor() {
  const { user } = useAuth()
  const canExport = hasPermission(user, Permission.EXPORT_TIMETABLE)
  const canManage = hasPermission(user, Permission.MANAGE_TIMETABLE)
  const [searchParams, setSearchParams] = useSearchParams()

  // 1. Perspective State (synced to URL query param)
  const perspective = searchParams.get("perspective") || "class-wise"

  const handlePerspectiveChange = (newPerspective) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set("perspective", newPerspective)
      return next
    })
  }

  // 2. Timetable Selection State (synced to URL query param)
  const {
    data: timetables = [],
    isLoading: isTimetablesLoading,
    refetch: refetchTimetables,
  } = useTimetables()
  const { data: activeTimetable, refetch: refetchActiveTimetable } = useActiveTimetable()
  const activateTimetableMutation = useActivateTimetable()

  const urlTimetableId = searchParams.get("timetable_id")
  const selectedTimetableId = useMemo(() => {
    if (urlTimetableId && timetables.some((t) => t.id === urlTimetableId)) {
      return urlTimetableId
    }
    if (activeTimetable?.id) {
      return activeTimetable.id
    }
    if (timetables.length > 0) {
      return timetables[0].id
    }
    return null
  }, [urlTimetableId, timetables, activeTimetable])

  const handleSelectTimetable = (timetableId) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set("timetable_id", timetableId)
      return next
    })
  }

  const currentTimetable = useMemo(() => {
    return timetables.find((t) => t.id === selectedTimetableId) || timetables[0] || null
  }, [selectedTimetableId, timetables])

  // Active timetable check
  const isViewingActiveTimetable = useMemo(() => {
    if (!selectedTimetableId) return true
    return currentTimetable ? Boolean(currentTimetable.is_active) : true
  }, [selectedTimetableId, currentTimetable])

  const handleQuickActivate = async () => {
    if (!selectedTimetableId) return
    const conflicts = assignBarProps?.conflictsCount || 0
    if (conflicts > 0) {
      toast.error(`Cannot activate timetable: ${conflicts} active schedule conflict(s) detected. Please resolve them first.`)
      return
    }
    try {
      await activateTimetableMutation.mutateAsync(selectedTimetableId)
      toast.success("Timetable activated successfully.")
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to activate timetable."
      toast.error(msg)
    }
  }

  // 3. Wing Selection State (synced to URL)
  const urlWing = searchParams.get("wing")
  const selectedWingIds = useMemo(() => {
    if (!urlWing || urlWing === "ALL") return []
    return urlWing.split(",").filter(Boolean)
  }, [urlWing])

  const handleSelectWingIds = (wingIds) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      if (wingIds.length === 0 || !wingIds[0]) {
        next.delete("wing")
      } else {
        next.set("wing", wingIds[0])
      }
      return next
    })
  }

  // 4. Search and Filters State (persisted across navigation)
  const [searchQuery, setSearchQuery] = useState(() => {
    return sessionStorage.getItem("timetable_search_query") || ""
  })

  const handleSearchChange = (query) => {
    setSearchQuery(query)
    if (query) {
      sessionStorage.setItem("timetable_search_query", query)
    } else {
      sessionStorage.removeItem("timetable_search_query")
    }
  }

  // 5. Assign Mode (Edit Mode) State (persisted across navigation)
  const [isAssignMode, setIsAssignMode] = useState(() => {
    return (
      searchParams.get("edit") === "true" ||
      sessionStorage.getItem("timetable_edit_mode") === "true"
    )
  })
  const [assignBarProps, setAssignBarProps] = useState(null)

  useEffect(() => {
    sessionStorage.setItem("timetable_edit_mode", isAssignMode ? "true" : "false")
  }, [isAssignMode])

  const handleToggleAssignMode = () => {
    setIsAssignMode((prev) => {
      const next = !prev
      sessionStorage.setItem("timetable_edit_mode", next ? "true" : "false")
      return next
    })
  }

  // 6. Zoom Settings (persisted to localStorage)
  const [zoomLevel, setZoomLevel] = useState(() => {
    const saved = localStorage.getItem("timetable_zoom")
    return saved ? parseInt(saved, 10) : 100
  })

  const handleZoomChange = (newZoom) => {
    setZoomLevel(newZoom)
    localStorage.setItem("timetable_zoom", String(newZoom))
  }

  // 7. Modals
  const [groupManager, setGroupManager] = useState(null)
  const [bellSetupSnapshot, setBellSetupSnapshot] = useState(null)
  const [isOpeningBellSetup, setIsOpeningBellSetup] = useState(false)
  const [isCreateTimetableOpen, setIsCreateTimetableOpen] = useState(false)
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false)
  const [isExportOpen, setIsExportOpen] = useState(false)
  const [isPrintOpen, setIsPrintOpen] = useState(false)

  // 8. Class-wise Timetable Data Query
  const {
    data: timetableData,
    isLoading: isClassWiseLoading,
    isError: isClassWiseError,
    refetch: refetchClassWise,
  } = useClassWiseTimetable({
    timetableId: selectedTimetableId,
    wingId: null, // Load all wings so selector has full wing/class/section data
  })

  const readiness = useTimetablePublishDiff(selectedTimetableId, { enabled: canManage })
  const wingsData = useMemo(() => timetableData?.wings || [], [timetableData?.wings])

  const handleOpenBellSetup = async () => {
    if (!selectedTimetableId || timetableData?.timetable?.id !== selectedTimetableId || isOpeningBellSetup) return
    setIsOpeningBellSetup(true)
    try {
      const snapshot = await getBellEditorSnapshotApi(selectedTimetableId)
      setBellSetupSnapshot({ ...snapshot, timetableId: selectedTimetableId, wings: wingsData })
    } catch {
      toast.error("Could not load the latest bell schedule. Please try again.")
    } finally {
      setIsOpeningBellSetup(false)
    }
  }

  // Flatten sections from wingsData for export and print
  const allSections = useMemo(() => {
    const list = []
    for (const w of wingsData) {
      for (const cls of w.classes || []) {
        for (const sec of cls.sections || []) {
          list.push({
            ...sec,
            class_id: cls.id,
            class_name: cls.name,
            wing_id: w.id,
          })
        }
      }
    }
    return list
  }, [wingsData])

  // Active wing ID: from URL or default to the first wing
  const activeWingId = useMemo(() => {
    if (selectedWingIds.length > 0) return selectedWingIds[0]
    return wingsData[0]?.id || null
  }, [selectedWingIds, wingsData])

  // Restore scroll position and highlight slot if returning from Manage School
  useEffect(() => {
    if (isClassWiseLoading || !timetableData) return

    const savedY = sessionStorage.getItem("timetable_scroll_y")
    const savedX = sessionStorage.getItem("timetable_scroll_x")
    const savedSlotKey = sessionStorage.getItem("timetable_scroll_slot_key")

    if (savedY !== null || savedSlotKey) {
      const timer = setTimeout(() => {
        let scrolled = false
        if (savedSlotKey) {
          const el = document.querySelector(`[data-slot-key="${savedSlotKey}"]`)
          if (el) {
            el.scrollIntoView({ behavior: "instant", block: "center" })
            el.classList.add("ring-2", "ring-primary", "ring-offset-2", "transition-all")
            setTimeout(() => {
              el.classList.remove("ring-2", "ring-primary", "ring-offset-2", "transition-all")
            }, 2000)
            scrolled = true
          }
        }
        if (!scrolled && savedY !== null) {
          window.scrollTo({
            top: parseInt(savedY, 10),
            left: parseInt(savedX || "0", 10),
            behavior: "instant",
          })
        }
        sessionStorage.removeItem("timetable_scroll_slot_key")
        sessionStorage.removeItem("timetable_scroll_y")
        sessionStorage.removeItem("timetable_scroll_x")
      }, 120)

      return () => clearTimeout(timer)
    }
  }, [isClassWiseLoading, timetableData])

  const handleRefreshAll = () => {
    refetchClassWise()
    refetchTimetables()
    refetchActiveTimetable()
    if (canManage && selectedTimetableId) void readiness.refetch()
  }

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-200 pb-12">
      <TimetableTitle mode="management" canManage={canManage} onChange={setSearchParams}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Editing draft</span>
          <div role="group" aria-label="Draft layout" className="flex rounded-lg border p-px">
            {["class-wise", "teacher-wise"].map(layout => (
              <Button key={layout} variant="ghost" size="sm" aria-pressed={perspective === layout}
                className="aria-pressed:bg-primary/10 aria-pressed:text-primary"
                onPress={() => handlePerspectiveChange(layout)}>
                {layout === "class-wise" ? "By class" : "By teacher"}
              </Button>
            ))}
          </div>
          <Button variant="ghost" size="sm" aria-label="Refresh draft" onPress={handleRefreshAll}
            isDisabled={isTimetablesLoading || isClassWiseLoading}><RefreshCw /></Button>
          {canManage && timetableData?.timetable?.id === selectedTimetableId && selectedTimetableId && <Button variant="outline" onPress={() => setGroupManager(selectedTimetableId)}>Subject groups</Button>}
          {canManage && (
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenBellSetup}
              disabled={!selectedTimetableId || timetableData?.timetable?.id !== selectedTimetableId || isOpeningBellSetup}
              className="h-9 px-3.5 rounded-xl border border-border/80 bg-background hover:bg-muted/60 text-foreground flex items-center gap-2 text-xs font-semibold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
              title="Configure period frames and bell schedules"
            >
              <Clock className="size-3.5 text-primary" />
              <span>Set Bell Timings</span>
            </Button>
          )}
        </div>
      </TimetableTitle>
      {readiness.data?.conflicts_summary?.length > 0 && <details className="rounded-lg border border-destructive/40 p-3">
        <summary>Draft needs attention · {readiness.data.conflict_count} issues</summary>
        <ul className="list-disc pl-5">{readiness.data.conflicts_summary.map((issue, i) => <li key={i}>{issue}</li>)}</ul>
      </details>}

      {/* 2. Non-Active Timetable Persistent Banner */}
      {!isViewingActiveTimetable && (
        <div className="bg-amber-500/10 border border-amber-500/20 px-4 py-2.5 rounded-2xl text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              <strong>Draft Mode:</strong> You are viewing an inactive timetable schedule. Changes made here will not affect live student and faculty rosters.
            </span>
          </div>

          {canManage && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handleQuickActivate}
              disabled={activateTimetableMutation.isPending}
              className="border-amber-500/40 text-amber-900 dark:text-amber-100 hover:bg-amber-500/15 font-semibold text-xs h-7 px-3 shrink-0"
            >
              Set as Active
            </Button>
          )}
        </div>
      )}

      {/* 3. Sticky Contextual Timetable Controls Header */}
      <TimetableHeader
        timetables={timetables}
        selectedTimetable={currentTimetable}
        selectedTimetableId={selectedTimetableId}
        publicationReview={readiness.data}
        onSelectTimetable={handleSelectTimetable}
        onCreateNewTimetable={canManage ? () => setIsCreateTimetableOpen(true) : undefined}
        wings={wingsData}
        selectedWingIds={activeWingId ? [activeWingId] : []}
        onSelectWingIds={handleSelectWingIds}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        canManage={canManage}
        isAssignMode={canManage && isAssignMode}
        onToggleAssignMode={handleToggleAssignMode}
        assignBarProps={assignBarProps}
        zoomLevel={zoomLevel}
        onZoomChange={handleZoomChange}
        onOpenPublish={currentTimetable ? () => setIsPublishModalOpen(true) : undefined}
        onOpenExport={canExport ? () => setIsExportOpen(true) : undefined}
        onOpenPrint={canExport ? () => setIsPrintOpen(true) : undefined}
      />

      {/* 4. Timetable Body Content */}
      {perspective === "teacher-wise" ? (
        <TeacherWiseGridView
          canManageSchool={hasPermission(user, Permission.MANAGE_SCHOOL)}
          timetableData={timetableData}
          isLoading={isTimetablesLoading || isClassWiseLoading}
          isError={isClassWiseError}
          onRetry={refetchClassWise}
          selectedWingId={activeWingId || "ALL"}
          searchQuery={searchQuery}
          isAssignMode={canManage && isAssignMode}
          onAssignBarPropsChange={setAssignBarProps}
          zoom={zoomLevel}
        />
      ) : (
        <ClassWiseGridView
          canManageSchool={hasPermission(user, Permission.MANAGE_SCHOOL)}
          timetableData={timetableData}
          isLoading={isTimetablesLoading || isClassWiseLoading}
          isError={isClassWiseError}
          onRetry={refetchClassWise}
          selectedWingId={activeWingId || "ALL"}
          searchQuery={searchQuery}
          isAssignMode={canManage && isAssignMode}
          onAssignBarPropsChange={setAssignBarProps}
          zoom={zoomLevel}
          onOpenBellSetup={canManage ? handleOpenBellSetup : undefined}
          onCreateNewTimetable={canManage ? () => setIsCreateTimetableOpen(true) : undefined}
        />
      )}

      {canManage && groupManager && groupManager === timetableData?.timetable?.id && <LecturePlannerDialog renderAssignment={undefined} data={timetableData} onClose={() => setGroupManager(null)} />}
      {/* 5. Modals */}
      {/* Publish Timetable Modal */}
      {isPublishModalOpen && currentTimetable && (
        <PublishTimetableModal
          isOpen={isPublishModalOpen}
          onClose={() => setIsPublishModalOpen(false)}
          timetable={currentTimetable}
          onPublished={() => {
            setSearchParams({ perspective: "class-wise" })
            refetchTimetables()
            refetchActiveTimetable()
            refetchClassWise()
          }}
        />
      )}

      {/* Export Timetable Modal */}
      {canExport && isExportOpen && currentTimetable && (
        <ExportTimetableModal
          isOpen={isExportOpen}
          onClose={() => setIsExportOpen(false)}
          timetable={currentTimetable}
          wings={wingsData}
          sections={allSections}
          teachers={timetableData?.eligible_teachers || []}
          conflictsCount={Math.max(readiness.data?.conflict_count || 0, assignBarProps?.conflictsCount || 0)}
        />
      )}

      {/* Print Timetable Modal */}
      {canExport && isPrintOpen && currentTimetable && (
        <PrintTimetableModal
          isOpen={isPrintOpen}
          onClose={() => setIsPrintOpen(false)}
          schoolName={user?.school_name || "School Timetable"}
          timetable={currentTimetable}
          wings={wingsData}
          sections={allSections}
          teachers={timetableData?.eligible_teachers || []}
          setups={timetableData?.setups || []}
          entries={timetableData?.entries || []}
          placements={timetableData?.lecture_plan?.placements}
        />
      )}

      {/* Bell Schedule Setup Modal */}
      {bellSetupSnapshot && bellSetupSnapshot.timetableId === selectedTimetableId && (
        <BellScheduleSetupModal
          isOpen
          onClose={() => setBellSetupSnapshot(null)}
          timetableId={selectedTimetableId}
          timetableVersion={bellSetupSnapshot.timetable_version}
          wings={bellSetupSnapshot.wings}
          initialSetups={bellSetupSnapshot.setups}
          onSaved={() => {
            toast.success("Bell schedule setups saved successfully.")
          }}
        />
      )}

      {/* Create New Timetable Modal */}
      {isCreateTimetableOpen && (
        <CreateTimetableModal
          isOpen={isCreateTimetableOpen}
          onClose={() => setIsCreateTimetableOpen(false)}
          existingTimetables={timetables}
          onCreated={(newTt) => {
            handleSelectTimetable(newTt.id)
          }}
        />
      )}
    </div>
  )
}

export default TimeTable
