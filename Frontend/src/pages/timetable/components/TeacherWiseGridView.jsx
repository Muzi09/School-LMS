import { VirtualizedTimetableBlock } from "./VirtualizedTimetableBlock"
import { teacherSummary, useTeacherTimetable } from "./useTeacherTimetable"
import { useState, useMemo, useCallback, useRef, useEffect } from "react"
import {
  User,
  GraduationCap,
} from "lucide-react"
import { SubjectAllocations } from "./SubjectAllocations"
import { duration } from "../lessonTime"
import { TeacherSchedule } from "./TeacherSchedule"
import { LecturePlannerDialog } from "./LecturePlannerDialog"
import { TeacherSlotAssignmentDialog } from "./TeacherSlotAssignmentDialog"
import { TimetableTooltip } from "./TimetableTooltip"
import { useBulkAssignSlot, useDeleteTimetableEntry } from "@/hooks/useTimetable"
import { toast } from "sonner"

export function TeacherWiseGridView({
  timetableData,
  isLoading = false,
  isError = false,
  searchQuery = "",
  selectedWingId = "ALL",
  zoom = 100,
  density = "comfortable",
  canManageSchool = false,
  isAssignMode = false,
  onAssignBarPropsChange = undefined,
  onRetry,
}) {
  const [dialogState, setDialogState] = useState({
    isOpen: false,
    cellData: null,
  })

  const bulkAssignMutation = useBulkAssignSlot()
  const deleteEntryMutation = useDeleteTimetableEntry()
  const inFlightSlotMutationsRef = useRef(new Map())

  const makeSlotMutationKey = useCallback((secId, day, periodId) => {
    return `${secId || ""}_${String(day || "").toUpperCase()}_${periodId || ""}`
  }, [])

  if (!isAssignMode && dialogState.isOpen) {
    setDialogState({ isOpen: false, cellData: null })
  }

  const {
    timetable,
    wings = [],
    setups = [],
    entries = [],
    eligible_teachers = [],
  } = timetableData || {}

  const allFlattenedSections = useMemo(() => {
    const list = []
    for (const w of wings || []) {
      for (const c of w.classes || []) {
        for (const s of c.sections || []) {
          list.push({
            ...s,
            class_id: c.id,
            class_name: c.name,
            wing_id: w.id,
            wing_name: w.name,
          })
        }
      }
    }
    return list
  }, [wings])

  const teacherData = useTeacherTimetable(allFlattenedSections, eligible_teachers, entries, setups, timetableData?.lecture_plan?.placements)
  const { weeks, conflictsCount, teacherAllocationsMap, classTeacherSections } = teacherData

  // Report assign bar metrics to parent Timetable header
  useEffect(() => {
    if (onAssignBarPropsChange) {
      onAssignBarPropsChange({
        conflictsCount,
        hasConflicts: conflictsCount > 0,
      })
    }
  }, [conflictsCount, onAssignBarPropsChange])

  // Keep class teachers visible when filtering by wing.
  const filteredTeachers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    return eligible_teachers.filter((t) => {
      const id = String(t.id)
      if (selectedWingId !== "ALL" &&
        !(teacherAllocationsMap.get(id) || []).some(a => a.section?.wing_id === selectedWingId) &&
        !(classTeacherSections.get(id) || []).some(section => section.wing_id === selectedWingId)) return false
      const name = `${t.first_name || ""} ${t.last_name || ""}`.toLowerCase()
      const dept = (t.department || t.designation || "").toLowerCase()
      const subj = (t.primary_subject || "").toLowerCase()
      return name.includes(q) || dept.includes(q) || subj.includes(q)
    })
  }, [eligible_teachers, searchQuery, selectedWingId, teacherAllocationsMap, classTeacherSections])

  // Slot assignment handler
  const handleAssignSlot = useCallback(
    async (payload) => {
      if (!timetable?.id || !dialogState.cellData) return
      const cell = dialogState.cellData

      const requestPayload = {
        timetable_id: timetable.id,
        section_id: payload.section_id,
        teacher_user_id: payload.teacher_user_id,
        period_id: payload.period.id,
        day_of_week: cell.day,
        subject_id: payload.subject_id,
        scope: payload.scope || "SLOT",
        apply_days: payload.apply_days || [cell.day],
        overwrite: true,
        _section: payload.section,
        _optimisticSubject: payload.subject,
        _optimisticTeacher: payload.teacher,
        _optimisticPeriod: payload.period,
      }

      setDialogState({ isOpen: false, cellData: null })

      const slotKey = makeSlotMutationKey(payload.section_id, cell.day, payload.period.id)
      const previousPromise = inFlightSlotMutationsRef.current.get(slotKey) || Promise.resolve()

      const mutationPromise = previousPromise
        .catch(() => {})
        .then(() => bulkAssignMutation.mutateAsync(requestPayload))
        .finally(() => {
          if (inFlightSlotMutationsRef.current.get(slotKey) === mutationPromise) {
            inFlightSlotMutationsRef.current.delete(slotKey)
          }
        })

      inFlightSlotMutationsRef.current.set(slotKey, mutationPromise)

      try {
        await mutationPromise
        toast.success("Timetable slot assigned successfully")
      } catch (err) {
        toast.error("Failed to assign slot: " + (err.message || "Unknown error"))
      }
    },
    [timetable, dialogState.cellData, bulkAssignMutation, makeSlotMutationKey]
  )

  // Slot unassign handler
  const handleUnassignSlot = useCallback(
    async (entryId, sectionIdOpt, slotContext) => {
      const entryToDelete =
        entries.find((e) => String(e.id) === String(entryId)) ||
        (String(dialogState.cellData?.currentEntry?.id) === String(entryId)
          ? dialogState.cellData.currentEntry
          : null)

      const secId =
        entryToDelete?.section_id ||
        sectionIdOpt ||
        dialogState.cellData?.currentEntry?.section_id ||
        null

      const targetDay =
        slotContext?.day ||
        entryToDelete?.day_of_week ||
        dialogState.cellData?.day

      const targetPeriodId =
        slotContext?.period?.id ||
        slotContext?.periodId ||
        entryToDelete?.period_id ||
        dialogState.cellData?.period?.id

      setDialogState({ isOpen: false, cellData: null })

      const slotKey = makeSlotMutationKey(secId, targetDay, targetPeriodId)
      const previousPromise = inFlightSlotMutationsRef.current.get(slotKey) || Promise.resolve()

      const unassignPromise = previousPromise
        .catch(() => {})
        .then(async () => {
          if (entryId && !String(entryId).startsWith("opt_")) {
            return deleteEntryMutation.mutateAsync({ entryId, sectionId: secId })
          }
          if (timetable?.id && secId && targetDay && targetPeriodId) {
            return bulkAssignMutation.mutateAsync({
              timetable_id: timetable.id, section_id: secId, day_of_week: targetDay,
              period_id: targetPeriodId, subject_id: null, scope: "SLOT",
            })
          }
        })
        .finally(() => {
          if (inFlightSlotMutationsRef.current.get(slotKey) === unassignPromise) {
            inFlightSlotMutationsRef.current.delete(slotKey)
          }
        })

      inFlightSlotMutationsRef.current.set(slotKey, unassignPromise)

      try {
        await unassignPromise
        toast.success("Slot unassigned")
      } catch (err) {
        toast.error("Failed to unassign slot: " + (err.message || "Unknown error"))
      }
    },
    [timetable, entries, dialogState.cellData, bulkAssignMutation, deleteEntryMutation, makeSlotMutationKey]
  )

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-64 rounded-2xl bg-muted/40 animate-pulse border border-border/60" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="py-16 text-center space-y-3">
        <p className="text-sm font-semibold text-destructive">Failed to load teacher schedules.</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="text-xs text-primary font-bold hover:underline"
          >
            Retry Loading
          </button>
        )}
      </div>
    )
  }

  if (filteredTeachers.length === 0) {
    return (
      <div className="py-16 text-center space-y-3 border border-dashed rounded-2xl bg-muted/20">
        <User className="size-8 mx-auto text-muted-foreground opacity-60" />
        <p className="text-sm font-semibold text-foreground">No faculty members found</p>
        <p className="text-xs text-muted-foreground">
          {searchQuery ? "Try refining your search terms." : "No active staff members are enrolled in the school."}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-20">
      {filteredTeachers.map((teacher, index) => {
        const tId = String(teacher.id)
        const tName = `${teacher.first_name || ""} ${teacher.last_name || ""}`.trim() || teacher.email
        const dept = teacher.tag || teacher.designation || teacher.department || "Teacher"
        const week = weeks.get(tId)
        const assignedCount = week.count
        const initials = `${teacher.first_name?.[0] || ""}${teacher.last_name?.[0] || ""}`.toUpperCase() || "T"

        const { subjectStatsList, ctLabel, isClassTeacher } = teacherSummary(teacher, teacherData)

        return (
          <VirtualizedTimetableBlock
            key={teacher.id}
            eager={index === 0}
            estimatedHeight={90 + week.days.length * (density === "compact" ? 40 : 52)}
            keepMounted={dialogState.cellData?.teacher?.id === teacher.id}
          >
          <div
            id={`teacher-card-${teacher.id}`}
            className="bg-card text-card-foreground rounded-2xl border border-primary/25 shadow-xs overflow-hidden transition-all hover:shadow-sm"
          >
            {/* TEACHER CARD HEADER: Compact 3-Zone x 2-Line Architecture (~48px height) */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 px-4 py-2 bg-muted/20 border-b border-border/60 min-h-[48px] md:grid-cols-[auto_minmax(0,1fr)_auto]">
              {/* Left: Avatar & Teacher Name & Designation */}
              <div className="flex min-w-0 max-w-[260px] items-center gap-2.5 md:min-w-[150px]">
                <div className="size-8 rounded-xl bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                  {initials}
                </div>
                <div className="flex flex-col justify-center min-w-0 leading-tight gap-0.5">
                  {/* Line 1: Teacher Name */}
                  <div className="flex items-center gap-1.5 truncate">
                    <span className="text-sm sm:text-base font-bold text-foreground tracking-tight truncate">
                      {tName}
                    </span>
                  </div>

                  {/* Class teacher assignments */}
                  <div
                    className="flex flex-wrap items-baseline gap-x-1 text-xs font-medium"
                    title={
                      isClassTeacher
                        ? `Class Teacher: ${ctLabel}${dept ? ` • ${dept}` : ""}`
                        : (dept || teacher.designation || "Faculty")
                    }
                  >
                    {isClassTeacher ? (
                      <>
                        <span className="min-w-0 break-words text-emerald-700 dark:text-emerald-300">
                          <GraduationCap className="mr-1 inline size-3 align-[-2px]" />
                          <span className="font-semibold">Class teacher for</span> {ctLabel}
                        </span>
                        {dept && (
                          <>
                            <span className="text-muted-foreground/40 font-normal">•</span>
                            <span className="text-muted-foreground truncate">{dept}</span>
                          </>
                        )}
                      </>
                    ) : (
                      <span className="text-muted-foreground truncate">
                        {dept || teacher.designation || "Faculty"}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <SubjectAllocations stats={subjectStatsList} teacherView />

              <div className="col-start-2 row-start-1 flex flex-col items-end gap-0.5 border-l border-border/50 pl-2 text-right text-xs text-muted-foreground md:col-start-3">
                <strong>Assigned {assignedCount}{week.capacity !== null && "/" + week.capacity}</strong>
                {week.capacity > 0 && <progress className="h-1.5 w-16 accent-primary sm:w-20" value={assignedCount} max={week.capacity} aria-label="Assigned periods" />}
                <div>{duration(week.minutes)} teaching</div>
                {week.hours.length > 0 && <div>{duration(week.days.reduce((n,d) => n + d.free.reduce((v,[a,b]) => v+b-a,0),0))} free</div>}
              </div>
            </div>
            <TeacherSchedule week={week} teacher={teacher} density={density} zoom={zoom} edit={isAssignMode}
              open={(day, period, currentEntry, at, stretch) => setDialogState({ isOpen: true, cellData: { teacher, day, period, currentEntry, at, stretch } })}
              remove={(id,secId) => {
                const e = entries.find(row => row.id === id)
                if (e?.placement_id) setDialogState({isOpen:true,cellData:{teacher,day:e.day_of_week,period:e.period,currentEntry:e,remove:true}})
                else handleUnassignSlot(id,secId)
              }} />
          </div>
          </VirtualizedTimetableBlock>
        )
      })}

      {/* TEACHER SLOT ASSIGNMENT DIALOG */}
      {dialogState.isOpen && (
        <LecturePlannerDialog data={timetableData} cell={dialogState.cellData}
          onClose={() => setDialogState({isOpen:false,cellData:null})}
          renderAssignment={dialogState.cellData.currentEntry?.placement_id ? undefined : (groupPanel, preferGroup, groupBusy) => <TeacherSlotAssignmentDialog canManageSchool={canManageSchool}
          groupPanel={dialogState.cellData.currentEntry ? null : groupPanel}
          preferGroup={preferGroup}
          groupBusy={groupBusy}
          isOpen={dialogState.isOpen}
          onClose={() => setDialogState({ isOpen: false, cellData: null })}
          cellData={dialogState.cellData}
          teacherAllocations={
            dialogState.cellData?.teacher?.id
              ? (teacherAllocationsMap.get(String(dialogState.cellData.teacher.id)) || []).filter(a => !dialogState.cellData.currentEntry || String(a.section.id) === String(dialogState.cellData.currentEntry.section_id))
              : []
          }
          setups={setups}
          existingEntries={entries}
          onAssign={handleAssignSlot}
          onUnassign={handleUnassignSlot}
          isSubmitting={bulkAssignMutation.isPending || deleteEntryMutation.isPending}
        />} />
      )}

      {/* FLOATING TIMETABLE TOOLTIP */}
      <TimetableTooltip />
    </div>
  )
}
