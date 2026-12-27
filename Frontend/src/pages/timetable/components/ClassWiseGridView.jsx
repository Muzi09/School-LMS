import { sectionDisplayName } from "@/lib/sectionNames"
import { setupForSection, scheduleGroups, periodsOn, lessonPeriod } from "../sectionSchedule"
import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import {
  CalendarDays,
  AlertTriangle,
  Clock,
  Plus,
  RefreshCw,
  FilterX,
  Loader2,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { ErrorBoundary } from "@/components/common/ErrorBoundary"
import { ClassWiseCard } from "./ClassWiseCard"
import { VirtualizedTimetableBlock } from "./VirtualizedTimetableBlock"
import { JumpToRail } from "./JumpToRail"
import { LecturePlannerDialog } from "./LecturePlannerDialog"
import { SlotAssignmentDialog } from "./SlotAssignmentDialog"
import { TimetableTooltip } from "./TimetableTooltip"
import {
  useBulkAssignSlot,
  useDeleteTimetableEntry,
  useMoveLesson,
} from "@/hooks/useTimetable"
import { parseTimetableQuery, sectionMatchesQuery } from "../searchUtils"
import { isNonTeachingPeriod } from "../bellTiming/validators"
import { getIsMac, formatTime12, formatClassSection } from "../timetableUtils"
import { toast } from "sonner"

const EMPTY_ITEMS = []

export function ClassWiseGridView({
  timetableData,
  isLoading = false,
  isError = false,
  onRetry,
  selectedWingId = "ALL", // "ALL" or array of wing IDs
  searchQuery = "",
  unassignedOnly = false,
  conflictsOnly = false,
  canManageSchool = false,
  isAssignMode = false,
  density = "comfortable",
  zoom = 100,
  onOpenBellSetup = undefined,
  onCreateNewTimetable = undefined,
  onAssignBarPropsChange = undefined,
}) {
  const [selectedSlotKey, setSelectedSlotKey] = useState(null)
  const [selectedSlotData, setSelectedSlotData] = useState(null)
  const [dialogState, setDialogState] = useState({
    isOpen: false,
    cellData: null,
  })
  const [copiedSlotData, setCopiedSlotData] = useState(null)

  // Undo / Redo history stacks
  const [historyStack, setHistoryStack] = useState([])
  const [futureStack, setFutureStack] = useState([])

  const [wasAssigning, setWasAssigning] = useState(isAssignMode)
  if (wasAssigning !== isAssignMode) {
    setWasAssigning(isAssignMode)
    if (!isAssignMode) {
      setSelectedSlotKey(null)
      setSelectedSlotData(null)
      setCopiedSlotData(null)
      setDialogState({ isOpen: false, cellData: null })
    }
  }

  // The mutation result objects change on every render. Use their stable methods
  // so the callbacks reported to the parent toolbar don't trigger a render loop.
  const { mutateAsync: assignSlot, mutate: assignSlotWithoutWaiting, isPending: isAssigningSlot } = useBulkAssignSlot()
  const { mutateAsync: moveLesson } = useMoveLesson()
  const { mutateAsync: removeEntry, isPending: isRemovingEntry } = useDeleteTimetableEntry()

  // In-memory per-slot mutation queue to ensure causal sequential execution and eliminate race conditions
  const inFlightSlotMutationsRef = useRef(new Map())
  const makeSlotMutationKey = useCallback((secId, day, periodId) => {
    return `${secId || ""}_${String(day || "").toUpperCase()}_${periodId || ""}`
  }, [])

  const {
    timetable,
    wings = EMPTY_ITEMS,
    setups = EMPTY_ITEMS,
    entries = EMPTY_ITEMS,
    eligible_teachers = EMPTY_ITEMS,
  } = timetableData || {}

  // Map setups by ID
  const setupMap = useMemo(() => {
    const map = new Map()
    for (const s of setups) {
      if (s.id) {
        map.set(s.id, s)
        map.set(String(s.id), s)
      }
    }
    return map
  }, [setups])

  // Map periods by ID across all setups, schedules, and entries
  const periodMap = useMemo(() => {
    const map = new Map()
    for (const s of setups) {
      for (const p of s.periods || []) {
        if (p.id) {
          map.set(p.id, p)
          map.set(String(p.id), p)
        }
      }
      for (const sch of s.schedules || []) {
        for (const p of sch.periods || []) {
          if (p.id) {
            map.set(p.id, p)
            map.set(String(p.id), p)
          }
        }
      }
    }
    for (const e of entries) {
      if (e.period?.id && !map.has(e.period.id)) {
        map.set(e.period.id, e.period)
        map.set(String(e.period.id), e.period)
      }
    }
    return map
  }, [setups, entries])

  const groupsFor = useCallback(section => scheduleGroups(setupForSection(section, setups)), [setups])
  const getSplitDaysForSectionAndDay = useCallback((section, day) =>
    groupsFor(section).find(group => group.days.includes(day))?.days || [], [groupsFor])
  const getAllDaysForSection = useCallback(section => groupsFor(section).flatMap(group => group.days), [groupsFor])

  // Filter wings according to selectedWingId (when actively searching, search across all wings)
  const activeWings = useMemo(() => {
    if (searchQuery && searchQuery.trim()) return wings
    if (!selectedWingId || selectedWingId === "ALL") return wings
    if (Array.isArray(selectedWingId)) {
      if (selectedWingId.length === 0) return wings
      const filtered = wings.filter((w) => selectedWingId.includes(w.id))
      return filtered.length > 0 ? filtered : wings
    }
    const single = wings.filter((w) => w.id === selectedWingId)
    return single.length > 0 ? single : wings
  }, [wings, selectedWingId, searchQuery])

  // Flattened sections for search, jumping, and keyboard navigation
  const allFlattenedSections = useMemo(() => {
    const list = []
    for (const w of activeWings) {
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
  }, [activeWings])

  // Group entries by section
  const entriesBySection = useMemo(() => {
    const map = new Map()
    for (const e of entries) {
      if (!map.has(e.section_id)) {
        map.set(e.section_id, [])
      }
      map.get(e.section_id).push(e)
    }
    return map
  }, [entries])

  // Real-time teacher conflict detection
  const { conflictMap, conflictIncidents } = useMemo(() => {
    /** @type {Record<string, string>} */
    const conflicts = {}
    const incidents = []
    const teacherDayMap = new Map() // key: `${teacher_user_id}_${day_of_week}` -> array of entries
    const teachersById = new Map(eligible_teachers.map(teacher => [String(teacher.id), teacher]))

    // Section-Subject fallback teacher lookup map
    const secSubTeacherLookup = new Map()
    for (const sec of allFlattenedSections) {
      for (const st of sec.subject_stats || []) {
        const tid = st.teacher_id || st.teacher?.id
        if (tid) {
          secSubTeacherLookup.set(`${sec.id}_${st.subject_id || st.id}`, String(tid))
        }
      }
    }

    for (const e of entries) {
      const fallbackTid = secSubTeacherLookup.get(`${e.section_id}_${e.subject_id}`)
      const teacherId = e.teacher?.id ? String(e.teacher.id) : (e.teacher_user_id ? String(e.teacher_user_id) : fallbackTid)
      if (!teacherId) continue
      const key = `${teacherId}_${e.day_of_week}`
      if (!teacherDayMap.has(key)) {
        teacherDayMap.set(key, [])
      }
      const teacherObj = e.teacher || teachersById.get(teacherId) || { id: teacherId, name: "Teacher" }
      teacherDayMap.get(key).push({
        ...e,
        teacher: teacherObj,
      })
    }

    const secLookup = new Map()
    const secObjMap = new Map()
    for (const s of allFlattenedSections) {
      const formatted = formatClassSection(s)
      secLookup.set(s.id, formatted)
      secLookup.set(String(s.id), formatted)
      secObjMap.set(s.id, s)
      secObjMap.set(String(s.id), s)
    }

    const getEffectivePeriod = e => lessonPeriod(e, groupsFor(secObjMap.get(e.section_id)))

    for (const tEntries of teacherDayMap.values()) {
      if (tEntries.length < 2) continue

      // Build adjacency graph of overlapping entries
      const adj = new Map()
      for (const e of tEntries) {
        adj.set(e.id, [])
      }

      for (let i = 0; i < tEntries.length; i++) {
        for (let j = i + 1; j < tEntries.length; j++) {
          const e1 = tEntries[i]
          const e2 = tEntries[j]
          if (e1.placement_id && e1.placement_id === e2.placement_id) continue
          const p1 = getEffectivePeriod(e1)
          const p2 = getEffectivePeriod(e2)

          if (p1 && p2 && p1.start_time && p1.end_time && p2.start_time && p2.end_time) {
            const parseMin = (t) => {
              if (!t) return null
              const [h, m] = String(t).split(":").map(Number)
              return (h || 0) * 60 + (m || 0)
            }
            const s1 = parseMin(p1.start_time)
            const end1 = parseMin(p1.end_time)
            const s2 = parseMin(p2.start_time)
            const end2 = parseMin(p2.end_time)

            // Overlapping time interval condition: max(start1, start2) < min(end1, end2)
            if (s1 != null && end1 != null && s2 != null && end2 != null && s1 < end2 && s2 < end1) {
              adj.get(e1.id).push(e2)
              adj.get(e2.id).push(e1)

              const sec1Name = secLookup.get(e1.section_id) || `Section ${e1.section_id?.slice?.(0, 4) || ""}`
              const sec2Name = secLookup.get(e2.section_id) || `Section ${e2.section_id?.slice?.(0, 4) || ""}`
              const t1Fmt = `${formatTime12(p1.start_time)} - ${formatTime12(p1.end_time)}`
              const t2Fmt = `${formatTime12(p2.start_time)} - ${formatTime12(p2.end_time)}`

              const msg1 = `Conflict: Double-booked with ${sec2Name} (${t2Fmt})`
              const msg2 = `Conflict: Double-booked with ${sec1Name} (${t1Fmt})`
              conflicts[e1.id] = msg1
              conflicts[String(e1.id)] = msg1
              conflicts[e2.id] = msg2
              conflicts[String(e2.id)] = msg2
            }
          }
        }
      }

      // Group overlapping entries into unique conflict incident clusters
      const visited = new Set()
      for (const e of tEntries) {
        if (!visited.has(e.id) && (adj.get(e.id) || []).length > 0) {
          const cluster = []
          const queue = [e]
          visited.add(e.id)

          while (queue.length > 0) {
            const current = queue.shift()
            cluster.push(current)
            for (const neighbor of adj.get(current.id) || []) {
              if (!visited.has(neighbor.id)) {
                visited.add(neighbor.id)
                queue.push(neighbor)
              }
            }
          }

          if (cluster.length > 1) {
            const secNames = cluster.map((ce) => secLookup.get(ce.section_id) || `Section ${ce.section_id?.slice?.(0, 4) || ""}`)
            const teacherName = cluster[0]?.teacher?.name || "Teacher"
            const firstPeriod = getEffectivePeriod(cluster[0])
            const timeRange = firstPeriod?.start_time && firstPeriod?.end_time
              ? `${formatTime12(firstPeriod.start_time)} - ${formatTime12(firstPeriod.end_time)}`
              : ""

            incidents.push({
              id: `conflict_cluster_${cluster.map((c) => c.id).sort().join("_")}`,
              entries: cluster,
              teacherName,
              sectionNames: secNames,
              sectionNamesLabel: secNames.join(" & "),
              day: cluster[0].day_of_week,
              period: firstPeriod,
              timeRange,
              title: `${teacherName} is double-booked: ${secNames.join(" & ")}${timeRange ? ` (${timeRange})` : ""}`,
            })
          }
        }
      }
    }

    return { conflictMap: conflicts, conflictIncidents: incidents }
  }, [entries, allFlattenedSections, groupsFor, eligible_teachers])

  // Filter classes & sections based on search query
  const filteredWings = useMemo(() => {
    if (!searchQuery && !unassignedOnly && !conflictsOnly) {
      return activeWings
    }

    const parsedQuery = parseTimetableQuery(searchQuery)

    return activeWings
      .map((wing) => {
        const matchingClasses = (wing.classes || [])
          .map((cls) => {
            const matchingSections = (cls.sections || []).filter((sec) => {
              if (unassignedOnly && sec.unassigned_slots === 0) return false

              if (conflictsOnly) {
                const secEntries = entriesBySection.get(sec.id) || []
                const hasConflict = secEntries.some((e) => conflictMap[e.id])
                if (!hasConflict) return false
              }

              if (!parsedQuery) return true

              const secEntries = entriesBySection.get(sec.id) || []
              return sectionMatchesQuery(cls, sec, parsedQuery, wing, secEntries)
            })

            if (matchingSections.length > 0) {
              return { ...cls, sections: matchingSections }
            }
            return null
          })
          .filter(Boolean)

        if (matchingClasses.length > 0) {
          return { ...wing, classes: matchingClasses }
        }
        return null
      })
      .filter(Boolean)
  }, [activeWings, searchQuery, unassignedOnly, conflictsOnly, entriesBySection, conflictMap])

  // Flattened classes for JumpToRail
  const flattenedClasses = useMemo(() => {
    const list = []
    const seen = new Set()
    const sourceWings = (searchQuery || unassignedOnly || conflictsOnly) ? filteredWings : activeWings
    for (const w of sourceWings) {
      for (const c of w.classes || []) {
        if (!seen.has(c.id)) {
          seen.add(c.id)
          list.push(c)
        }
      }
    }
    return list
  }, [activeWings, filteredWings, searchQuery, unassignedOnly, conflictsOnly])

  // Visible sections list currently rendered on the page for keyboard navigation jumping
  const visibleSections = useMemo(() => {
    const list = []
    const sourceWings = (searchQuery || unassignedOnly || conflictsOnly) ? filteredWings : activeWings
    for (const w of sourceWings) {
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
  }, [activeWings, filteredWings, searchQuery, unassignedOnly, conflictsOnly])

  // Modern in-app dialog state for clearing conflict incidents / all conflicts
  const [confirmClearDialog, setConfirmClearDialog] = useState({
    isOpen: false,
    title: "",
    message: "",
    entries: [],
  })
  const [isClearingConflicts, setIsClearingConflicts] = useState(false)

  // 1-Click Clear Handlers for single incident or all conflicts
  const handleClearConflictIncident = useCallback((incident) => {
    if (!incident?.entries || incident.entries.length === 0) return
    setConfirmClearDialog({
      isOpen: true,
      title: "Clear Conflict Incident",
      message: `Are you sure you want to unassign all ${incident.entries.length} slots involved in this conflict incident? These slots will be freed up for reassignment.`,
      entries: incident.entries,
    })
  }, [])

  const handleClearAllConflicts = useCallback(() => {
    const allConflictedEntries = []
    for (const inc of conflictIncidents) {
      for (const e of inc.entries) {
        if (e?.id && !allConflictedEntries.some((x) => String(x.id) === String(e.id))) {
          allConflictedEntries.push(e)
        }
      }
    }
    if (allConflictedEntries.length === 0) return

    setConfirmClearDialog({
      isOpen: true,
      title: "Clear All Conflicts",
      message: `Are you sure you want to unassign all ${allConflictedEntries.length} conflicting slots? This will free up these periods across the affected classes so you can reassign them cleanly.`,
      entries: allConflictedEntries,
    })
  }, [conflictIncidents])

  const handleExecuteClearConflicts = useCallback(async () => {
    const entriesToClear = confirmClearDialog.entries || []
    if (entriesToClear.length === 0) {
      setConfirmClearDialog((prev) => ({ ...prev, isOpen: false }))
      return
    }

    setIsClearingConflicts(true)
    try {
      for (const entry of entriesToClear) {
        await removeEntry({
          entryId: entry.id,
          sectionId: entry.section_id,
        })
      }
      toast.success(`Cleared ${entriesToClear.length} conflicting slot(s).`)
      setConfirmClearDialog((prev) => ({ ...prev, isOpen: false, entries: [] }))
    } catch {
      toast.error("Failed to clear conflicting slots.")
    } finally {
      setIsClearingConflicts(false)
    }
  }, [confirmClearDialog.entries, removeEntry])

  // Issues list for AssignModeBar & Drawer
  const issuesList = useMemo(() => {
    const list = []

    // 1. Conflicts (1 issue per conflict incident)
    for (const incident of conflictIncidents) {
      const targetEntry = incident.entries[1] || incident.entries[0]
      const targetSec =
        allFlattenedSections.find((s) => String(s.id) === String(targetEntry.section_id)) ||
        targetEntry.section ||
        {}
      const periodObj =
        targetEntry.period ||
        periodMap.get(targetEntry.period_id) || {
          id: targetEntry.period_id,
          period_number: targetEntry.period_number,
          start_time: targetEntry.period?.start_time,
          end_time: targetEntry.period?.end_time,
        }

      const resolveConflict = () => {
        const el = document.getElementById(`class-section-${targetEntry.section_id}`)
        el?.scrollIntoView({ behavior: "smooth", block: "center" })

        const slotKey = `${targetEntry.section_id}_${targetEntry.day_of_week}_${targetEntry.period_id || targetEntry.period_number}`
        setSelectedSlotKey(slotKey)

        setDialogState({
          isOpen: true,
          cellData: {
            section: targetSec,
            day: targetEntry.day_of_week,
            period: periodObj,
            currentEntry: targetEntry,
            scheduleDays: getSplitDaysForSectionAndDay(targetSec, targetEntry.day_of_week),
            allDays: getAllDaysForSection(targetSec),
            timetableId: timetable?.id,
          },
        })
      }

      list.push({
        id: incident.id,
        type: "conflict",
        title: incident.title,
        sectionName: incident.sectionNamesLabel,
        day: incident.day,
        periodLabel: periodObj.period_number ? `P${periodObj.period_number}` : "Period",
        period: periodObj,
        section: targetSec,
        entry: targetEntry,
        onJump: () => {
          const el = document.getElementById(`class-section-${targetEntry.section_id}`)
          el?.scrollIntoView({ behavior: "smooth", block: "center" })
        },
        onResolve: resolveConflict,
        onClear: () => handleClearConflictIncident(incident),
      })
    }

    // 2. Unassigned
    for (const sec of allFlattenedSections) {
      if (sec.unassigned_slots > 0) {
        list.push({
          id: `unassigned_${sec.id}`,
          type: "unassigned",
          title: `${sec.unassigned_slots} period slots unassigned`,
          sectionName: `${sec.class_name} ${sectionDisplayName(sec.name)}`.trim(),
          day: "Weekly",
          periodLabel: "Slots",
          onJump: () => {
            const el = document.getElementById(`class-section-${sec.id}`)
            el?.scrollIntoView({ behavior: "smooth", block: "center" })
          },
        })
      }
    }

    return list
  }, [conflictIncidents, allFlattenedSections, periodMap, timetable?.id, getAllDaysForSection, getSplitDaysForSectionAndDay, handleClearConflictIncident])

  // Total expected slots across all active sections
  const totalSlotsCount = useMemo(() => allFlattenedSections.reduce((count, section) =>
    count + groupsFor(section).reduce((n, group) =>
      n + group.days.length * group.periods.filter(p => !isNonTeachingPeriod(p)).length, 0), 0),
  [allFlattenedSections, groupsFor])

  const totalAssignedSlotsCount = useMemo(() => {
    const groupsBySection = new Map(allFlattenedSections.map(sec => [sec.id, groupsFor(sec)]))
    return entries.filter(e => {
      const period = lessonPeriod(e, groupsBySection.get(e.section_id) || [])
      return (e.subject_id || e.subject) && period && !isNonTeachingPeriod(period)
    }).length
  }, [allFlattenedSections, entries, groupsFor])
  const totalUnassignedCount = Math.max(0, totalSlotsCount - totalAssignedSlotsCount)
  const completionPct = totalSlotsCount ? Math.min(100, Math.round(100 * totalAssignedSlotsCount / totalSlotsCount)) : 0

  const totalConflictsCount = conflictIncidents.length

  // Conflict resolution handler to open SlotAssignmentDialog directly from popover or list
  const handleResolveConflict = useCallback(
    (conflict) => {
      if (conflict?.onResolve) {
        conflict.onResolve()
        return
      }
      if (conflict?.entry) {
        const sec =
          conflict.section ||
          allFlattenedSections.find((s) => String(s.id) === String(conflict.entry.section_id)) ||
          conflict.entry.section ||
          {}
        const periodObj =
          conflict.period ||
          periodMap.get(conflict.entry.period_id) || {
            id: conflict.entry.period_id,
            period_number: conflict.entry.period_number,
            start_time: conflict.entry.period?.start_time,
            end_time: conflict.entry.period?.end_time,
          }
        const el = document.getElementById(`class-section-${conflict.entry.section_id}`)
        el?.scrollIntoView({ behavior: "smooth", block: "center" })
        setDialogState({
          isOpen: true,
          cellData: {
            section: sec,
            day: conflict.entry.day_of_week,
            period: periodObj,
            currentEntry: conflict.entry,
            scheduleDays: getSplitDaysForSectionAndDay(sec, conflict.entry.day_of_week),
            allDays: getAllDaysForSection(sec),
            timetableId: timetable?.id,
          },
        })
      }
    },
    [allFlattenedSections, periodMap, timetable?.id, getSplitDaysForSectionAndDay, getAllDaysForSection]
  )

  // Available subjects for the currently opened slot dialog
  const availableSubjectsForDialog = useMemo(() => {
    if (!dialogState.cellData?.section) return []
    const sec = dialogState.cellData.section
    const liveSec =
      allFlattenedSections.find((s) => String(s.id) === String(sec.id)) || sec
    const rawList = liveSec.subject_stats || liveSec.subjects || []
    return rawList.map((s) => ({
      id: s.subject_id || s.id,
      subject_id: s.subject_id || s.id,
      name: s.name,
      code: s.code,
      category: s.category || (s.is_academic ? "academic" : "non_academic"),
      is_academic: s.is_academic !== undefined ? s.is_academic : s.category === "academic",
      assigned: s.assigned ?? s.current_assigned ?? 0,
      target: s.target ?? s.target_weekly ?? (s.is_academic ? 6 : 3),
      target_weekly: s.target ?? s.target_weekly ?? (s.is_academic ? 6 : 3),
      current_assigned: s.assigned ?? s.current_assigned ?? 0,
      teacher_id: s.teacher_id || s.teacher?.id || null,
      room_number: s.room_number,
      teacher: s.teacher || null,
    }))
  }, [dialogState.cellData, allFlattenedSections])

  // Handle slot assignment
  const handleAssignSlot = useCallback(
    async (payload) => {
      if (!timetable?.id || !dialogState.cellData) return

      const cell = dialogState.cellData
      const targetDays =
        payload.apply_days ||
        cell.scheduleDays ||
        getSplitDaysForSectionAndDay(cell.section, cell.day)

      const liveSec =
        allFlattenedSections.find((s) => String(s.id) === String(cell.section?.id)) || cell.section

      const allocatedTeacher =
        payload.teacher ||
        liveSec?.subject_stats?.find((s) => String(s.subject_id || s.id) === String(payload.subject_id))?.teacher ||
        null

      const allocatedTeacherId =
        payload.teacher_user_id ||
        allocatedTeacher?.id ||
        liveSec?.subject_stats?.find((s) => String(s.subject_id || s.id) === String(payload.subject_id))?.teacher_id ||
        null

      const requestPayload = {
        timetable_id: timetable.id,
        section_id: cell.section.id,
        day_of_week: cell.day,
        period_id: cell.period.id,
        subject_id: payload.subject_id,
        teacher_user_id: allocatedTeacherId,
        scope: payload.scope || "SLOT",
        target_count: payload.target_count || null,
        apply_days:
          payload.apply_days && payload.apply_days.length > 0
            ? payload.apply_days
            : payload.scope === "ALL_DAYS"
            ? (cell.allDays || ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"])
            : payload.scope === "WEEKDAYS"
            ? targetDays
            : [cell.day],
        overwrite: payload.overwrite ?? true,
        _optimisticSubject: payload.subject || null,
        _optimisticTeacher: allocatedTeacher,
        _optimisticPeriod: cell.period,
        _section: liveSec,
      }

      // Record for undo
      const prevEntry = cell.currentEntry
      setHistoryStack((prev) => [
        ...prev,
        {
          type: "ASSIGN",
          prevEntry,
          payload: requestPayload,
        },
      ])
      setFutureStack([])

      // Close dialog immediately for instant 0 ms feedback
      setDialogState({ isOpen: false, cellData: null })

      const slotKey = makeSlotMutationKey(cell.section.id, cell.day, cell.period.id)
      const previousPromise = inFlightSlotMutationsRef.current.get(slotKey) || Promise.resolve()

      const mutationPromise = previousPromise
        .catch(() => {})
        .then(() => assignSlot(requestPayload))
        .finally(() => {
          if (inFlightSlotMutationsRef.current.get(slotKey) === mutationPromise) {
            inFlightSlotMutationsRef.current.delete(slotKey)
          }
        })

      inFlightSlotMutationsRef.current.set(slotKey, mutationPromise)

      try {
        await mutationPromise
        if (!payload.silent) {
          toast.success("Timetable slot assigned successfully")
        }
      } catch (err) {
        if (!payload.silent) {
          toast.error("Failed to assign slot: " + (err.message || "Unknown error"))
        }
      }
    },
    [timetable, dialogState.cellData, assignSlot, getSplitDaysForSectionAndDay, makeSlotMutationKey, allFlattenedSections]
  )

  // Handle any pending assign now slot assignment when returning from Manage School
  useEffect(() => {
    if (!timetable?.id || !entries) return
    const rawTarget = sessionStorage.getItem("timetable_assign_now_target")
    if (!rawTarget) return

    try {
      const target = JSON.parse(rawTarget)
      const hasSlot = entries.some(
        (e) =>
          String(e.section_id) === String(target.sectionId) &&
          String(e.day_of_week) === String(target.day) &&
          String(e.period_id) === String(target.periodId) &&
          String(e.subject_id || e.subject?.id) === String(target.subjectId)
      )

      if (!hasSlot && target.subjectId && target.timetableId) {
        assignSlotWithoutWaiting({
          timetable_id: target.timetableId,
          section_id: target.sectionId,
          day_of_week: target.day,
          period_id: target.periodId,
          subject_id: target.subjectId,
          teacher_user_id: null,
          scope: "SLOT",
          overwrite: true,
        })
      }
      sessionStorage.removeItem("timetable_assign_now_target")
    } catch (e) {
      console.error("Error processing pending assign target:", e)
      sessionStorage.removeItem("timetable_assign_now_target")
    }
  }, [timetable, entries, assignSlotWithoutWaiting])

  // Handle slot unassign
  const handleUnassignSlot = useCallback(
    async (entryId, sectionIdOpt, slotContext, fallbackEntry = null) => {
      const entryToDelete =
        entries.find((e) => String(e.id) === String(entryId)) ||
        (String(fallbackEntry?.id) === String(entryId)
          ? fallbackEntry
          : null)

      if (entryToDelete?.placement_id) {
        setDialogState({isOpen:true, cellData:{section:entryToDelete.section, day:entryToDelete.day_of_week,
          period:entryToDelete.period, currentEntry:entryToDelete, remove:true}})
        return
      }
      const secId =
        entryToDelete?.section_id ||
        sectionIdOpt ||
        null

      const targetDay =
        slotContext?.day ||
        entryToDelete?.day_of_week

      const targetPeriodId =
        slotContext?.period?.id ||
        slotContext?.periodId ||
        entryToDelete?.period_id ||
        entryToDelete?.period?.id

      // Record for undo
      if (entryToDelete) {
        setHistoryStack((prev) => [
          ...prev,
          {
            type: "UNASSIGN",
            entry: entryToDelete,
          },
        ])
        setFutureStack([])
      }

      // Close dialog immediately if open
      setDialogState({ isOpen: false, cellData: null })

      const slotKey = makeSlotMutationKey(secId, targetDay, targetPeriodId)
      const previousPromise = inFlightSlotMutationsRef.current.get(slotKey) || Promise.resolve()

      const unassignPromise = previousPromise
        .catch(() => {})
        .then(async () => {
          if (entryId && !String(entryId).startsWith("opt_")) {
            return removeEntry({ entryId, sectionId: secId })
          }
          if (entryId && !String(entryId).startsWith("opt_")) {
            return removeEntry({ entryId, sectionId: secId })
          }
          if (timetable?.id && secId && targetDay && targetPeriodId) {
            return assignSlot({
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
        console.error("Failed to unassign slot with primary handler:", err)
        // Fallback: If delete by ID failed (e.g. invalid UUID or stale reference), unassign by slot coordinates
        if (timetable?.id && secId && targetDay && targetPeriodId) {
          try {
            await assignSlot({
              timetable_id: timetable.id,
              section_id: secId,
              day_of_week: targetDay,
              period_id: targetPeriodId,
              subject_id: null,
              scope: "SLOT",
            })
            toast.success("Slot unassigned")
            return
          } catch (fallbackErr) {
            console.error("Fallback unassign by slot failed:", fallbackErr)
          }
        }
        toast.error("Failed to unassign slot")
      }
    },
    [entries, timetable?.id, removeEntry, assignSlot, makeSlotMutationKey]
  )

  // Handle moving / swapping slots via drag and drop
  const handleMoveSlot = useCallback(
    async (sourceSlot, targetSlot, isCopy = false) => {
      if (!timetable?.id) return
      if (
        sourceSlot.section.id === targetSlot.section.id &&
        sourceSlot.day === targetSlot.day &&
        sourceSlot.period.id === targetSlot.period.id
      ) {
        return // Dropped on self
      }

      const srcEntry = sourceSlot.entry
      const tgtEntry = targetSlot.entry
      if (!srcEntry) return

      try {
        if (isCopy) {
          // Copy source entry to target
          await assignSlot({
            timetable_id: timetable.id,
            section_id: targetSlot.section.id,
            day_of_week: targetSlot.day,
            period_id: targetSlot.period.id,
            subject_id: srcEntry.subject.id,
            teacher_user_id: srcEntry.teacher?.id || null,
            scope: "SLOT",
          })
          toast.success("Slot copied")
        } else {
          await moveLesson({
            entryId: srcEntry.id, timetable_id: timetable.id,
            source_section_id: sourceSlot.section.id, source_day: sourceSlot.day, source_period_id: sourceSlot.period.id,
            section_id: targetSlot.section.id, day_of_week: targetSlot.day, period_id: targetSlot.period.id,
            expected_target_id: tgtEntry?.id || null,
          })
          toast.success(tgtEntry ? "Slots swapped" : "Slot moved")
        }
      } catch (err) {
        toast.error("Failed to move slot: " + (err.message || ""))
      }
    },
    [timetable, assignSlot, moveLesson]
  )

  // Undo action
  const handleUndo = useCallback(async () => {
    if (historyStack.length === 0) return
    const lastAction = historyStack[historyStack.length - 1]
    const remaining = historyStack.slice(0, -1)
    setHistoryStack(remaining)
    setFutureStack((prev) => [...prev, lastAction])

    try {
      if (lastAction.type === "ASSIGN") {
        if (lastAction.prevEntry) {
          // Restore previous entry
          await assignSlot({
            timetable_id: timetable.id,
            section_id: lastAction.prevEntry.section_id,
            day_of_week: lastAction.prevEntry.day_of_week,
            period_id: lastAction.prevEntry.period_id,
            subject_id: lastAction.prevEntry.subject.id,
            teacher_user_id: lastAction.prevEntry.teacher?.id || null,
            scope: "SLOT",
          })
        } else {
          // It was previously empty, clear it
          const currentE = entries.find(
            (e) =>
              e.section_id === lastAction.payload.section_id &&
              e.day_of_week === lastAction.payload.day_of_week &&
              e.period_id === lastAction.payload.period_id
          )
          if (currentE) {
            await removeEntry({
              entryId: currentE.id,
              sectionId: currentE.section_id,
            })
          }
        }
        toast.success("Undone")
      } else if (lastAction.type === "UNASSIGN") {
        // Re-create the deleted entry
        await assignSlot({
          timetable_id: timetable.id,
          section_id: lastAction.entry.section_id,
          day_of_week: lastAction.entry.day_of_week,
          period_id: lastAction.entry.period_id,
          subject_id: lastAction.entry.subject.id,
          teacher_user_id: lastAction.entry.teacher?.id || null,
          scope: "SLOT",
        })
        toast.success("Undone unassign")
      }
    } catch {
      toast.error("Undo failed")
    }
  }, [historyStack, timetable, entries, assignSlot, removeEntry])

  // Redo action
  const handleRedo = useCallback(async () => {
    if (futureStack.length === 0) return
    const nextAction = futureStack[futureStack.length - 1]
    const remaining = futureStack.slice(0, -1)
    setFutureStack(remaining)
    setHistoryStack((prev) => [...prev, nextAction])

    try {
      if (nextAction.type === "ASSIGN") {
        await assignSlot(nextAction.payload)
        toast.success("Redone")
      }
    } catch {
      toast.error("Redo failed")
    }
  }, [futureStack, assignSlot])

  // Sync AssignModeBar props to parent (so it can render smoothly inside TimetableHeader)
  useEffect(() => {
    onAssignBarPropsChange?.({
      unassignedCount: totalUnassignedCount,
      conflictsCount: totalConflictsCount,
      completionPct,
      canUndo: historyStack.length > 0,
      canRedo: futureStack.length > 0,
      onUndo: handleUndo,
      onRedo: handleRedo,
      issuesList,
      onResolveConflict: handleResolveConflict,
      onClearAllConflicts: handleClearAllConflicts,
    })
  }, [
    totalUnassignedCount,
    totalConflictsCount,
    completionPct,
    historyStack.length,
    futureStack.length,
    handleUndo,
    handleRedo,
    issuesList,
    handleResolveConflict,
    handleClearAllConflicts,
    onAssignBarPropsChange,
  ])

  // Helper to get applicable days, sorted periods, and teaching-only periods (skipping non-teaching slots)
  const getSectionScheduleAndTeachingPeriods = useCallback((section, day) => {
    const groups = groupsFor(section)
    const periods = periodsOn(groups, day)
    return { appDays: groups.flatMap(g => g.days), periods, teachingPeriods: periods.filter(p => !isNonTeachingPeriod(p)) }
  }, [groupsFor])

  // Keyboard arrow and class jumping navigation between teaching slots
  const handleArrowNavigation = useCallback(
    (direction, isJumpClass = false) => {
      if (visibleSections.length === 0) return

      // If no slot is selected, select the first valid teaching slot of the first section
      if (!selectedSlotData?.section || !selectedSlotData?.period) {
        const firstSec = visibleSections[0]
        const firstDay = "MONDAY"
        const { teachingPeriods } = getSectionScheduleAndTeachingPeriods(firstSec, firstDay)
        if (teachingPeriods.length > 0) {
          const targetPeriod = teachingPeriods[0]
          const targetEntry =
            entries.find(
              (e) =>
                e.section_id === firstSec.id &&
                e.day_of_week === firstDay &&
                String(e.period_id) === String(targetPeriod.id)
            ) || null
          const nextSlotKey = `${firstSec.id}_${firstDay}_${targetPeriod.id || targetPeriod.period_number}`
          setSelectedSlotKey(nextSlotKey)
          setSelectedSlotData({
            section: firstSec,
            day: firstDay,
            period: targetPeriod,
            entry: targetEntry,
          })
          requestAnimationFrame(() => {
            const cellEl = document.querySelector(`[data-slot-key="${nextSlotKey}"]`)
            cellEl?.scrollIntoView({ behavior: "smooth", block: "nearest" })
          })
        }
        return
      }

      const currentSec = selectedSlotData.section
      const currentDay = selectedSlotData.day
      const currentPeriod = selectedSlotData.period

      const secIdx = visibleSections.findIndex((s) => s.id === currentSec.id)
      if (secIdx === -1) return

      let targetSec = currentSec
      let targetDay = currentDay
      let targetPeriod = null

      const { appDays, teachingPeriods } = getSectionScheduleAndTeachingPeriods(currentSec, currentDay)
      const dayIdx = appDays.indexOf(currentDay)
      const currentPeriodNum = currentPeriod.period_number
      const tIdx = teachingPeriods.findIndex(
        (p) => (p.id && p.id === currentPeriod.id) || p.period_number === currentPeriodNum
      )

      // Direct class jumping (e.g. PageDown/PageUp or Cmd/Ctrl+Down/Up)
      if (isJumpClass) {
        if (direction === "ArrowDown" || direction === "PageDown") {
          if (secIdx < visibleSections.length - 1) {
            targetSec = visibleSections[secIdx + 1]
          }
        } else if (direction === "ArrowUp" || direction === "PageUp") {
          if (secIdx > 0) {
            targetSec = visibleSections[secIdx - 1]
          }
        }

        const targetSched = getSectionScheduleAndTeachingPeriods(targetSec, targetDay)
        targetDay = targetSched.appDays.includes(targetDay) ? targetDay : (targetSched.appDays[0] || targetDay)
        const targetTP = targetSched.teachingPeriods
        if (targetTP.length > 0) {
          targetPeriod =
            targetTP.find((p) => p.period_number === currentPeriodNum) ||
            targetTP.reduce((closest, curr) =>
              Math.abs(curr.period_number - currentPeriodNum) < Math.abs(closest.period_number - currentPeriodNum)
                ? curr
                : closest
            )
        }
      } else if (direction === "ArrowRight") {
        if (tIdx >= 0 && tIdx < teachingPeriods.length - 1) {
          // Next teaching period on the same day (skipping recess, activity, extra-curricular)
          targetPeriod = teachingPeriods[tIdx + 1]
        } else if (dayIdx >= 0 && dayIdx < appDays.length - 1) {
          // Wrap to next day's first teaching period
          targetDay = appDays[dayIdx + 1]
          const nextDaySched = getSectionScheduleAndTeachingPeriods(targetSec, targetDay)
          targetPeriod = nextDaySched.teachingPeriods[0] || null
        } else if (secIdx < visibleSections.length - 1) {
          // End of current class timetable -> JUMP to next class timetable's first day & first teaching period!
          targetSec = visibleSections[secIdx + 1]
          const nextSecSched = getSectionScheduleAndTeachingPeriods(targetSec, "MONDAY")
          targetDay = nextSecSched.appDays[0] || "MONDAY"
          targetPeriod = nextSecSched.teachingPeriods[0] || null
        }
      } else if (direction === "ArrowLeft") {
        if (tIdx > 0) {
          // Previous teaching period on the same day (skipping recess, activity, extra-curricular)
          targetPeriod = teachingPeriods[tIdx - 1]
        } else if (dayIdx > 0) {
          // Wrap to previous day's last teaching period
          targetDay = appDays[dayIdx - 1]
          const prevDaySched = getSectionScheduleAndTeachingPeriods(targetSec, targetDay)
          targetPeriod = prevDaySched.teachingPeriods[prevDaySched.teachingPeriods.length - 1] || null
        } else if (secIdx > 0) {
          // Start of current class timetable -> JUMP to previous class timetable's last day & last teaching period!
          targetSec = visibleSections[secIdx - 1]
          const prevSecDays = setupMap.get(targetSec.setup_id)?.applicable_days || [
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
          ]
          targetDay = prevSecDays[prevSecDays.length - 1] || "FRIDAY"
          const prevSecSched = getSectionScheduleAndTeachingPeriods(targetSec, targetDay)
          targetPeriod = prevSecSched.teachingPeriods[prevSecSched.teachingPeriods.length - 1] || null
        }
      } else if (direction === "ArrowDown") {
        if (dayIdx >= 0 && dayIdx < appDays.length - 1) {
          // Move down to next day in same class
          targetDay = appDays[dayIdx + 1]
          const nextDaySched = getSectionScheduleAndTeachingPeriods(targetSec, targetDay)
          const targetTP = nextDaySched.teachingPeriods
          if (targetTP.length > 0) {
            targetPeriod =
              targetTP.find((p) => p.period_number === currentPeriodNum) ||
              targetTP.reduce((closest, curr) =>
                Math.abs(curr.period_number - currentPeriodNum) < Math.abs(closest.period_number - currentPeriodNum)
                  ? curr
                  : closest
              )
          }
        } else if (secIdx < visibleSections.length - 1) {
          // Last day of current class -> JUMP TO NEXT CLASS TIMETABLE!
          targetSec = visibleSections[secIdx + 1]
          const nextSecSched = getSectionScheduleAndTeachingPeriods(targetSec, "MONDAY")
          targetDay = nextSecSched.appDays[0] || "MONDAY"
          const targetTP = nextSecSched.teachingPeriods
          if (targetTP.length > 0) {
            targetPeriod =
              targetTP.find((p) => p.period_number === currentPeriodNum) ||
              targetTP[0]
          }
        }
      } else if (direction === "ArrowUp") {
        if (dayIdx > 0) {
          // Move up to previous day in same class
          targetDay = appDays[dayIdx - 1]
          const prevDaySched = getSectionScheduleAndTeachingPeriods(targetSec, targetDay)
          const targetTP = prevDaySched.teachingPeriods
          if (targetTP.length > 0) {
            targetPeriod =
              targetTP.find((p) => p.period_number === currentPeriodNum) ||
              targetTP.reduce((closest, curr) =>
                Math.abs(curr.period_number - currentPeriodNum) < Math.abs(closest.period_number - currentPeriodNum)
                  ? curr
                  : closest
              )
          }
        } else if (secIdx > 0) {
          // First day (Monday) of current class -> JUMP TO PREVIOUS CLASS TIMETABLE!
          targetSec = visibleSections[secIdx - 1]
          const prevSecDays = setupMap.get(targetSec.setup_id)?.applicable_days || [
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
          ]
          targetDay = prevSecDays[prevSecDays.length - 1] || "FRIDAY"
          const prevSecSched = getSectionScheduleAndTeachingPeriods(targetSec, targetDay)
          const targetTP = prevSecSched.teachingPeriods
          if (targetTP.length > 0) {
            targetPeriod =
              targetTP.find((p) => p.period_number === currentPeriodNum) ||
              targetTP[targetTP.length - 1]
          }
        }
      }

      if (!targetPeriod) return

      const targetEntry =
        entries.find(
          (e) =>
            e.section_id === targetSec.id &&
            e.day_of_week === targetDay &&
            String(e.period_id) === String(targetPeriod.id)
        ) || null

      const nextSlotKey = `${targetSec.id}_${targetDay}_${targetPeriod.id || targetPeriod.period_number}`
      const nextSlotData = {
        section: targetSec,
        day: targetDay,
        period: targetPeriod,
        entry: targetEntry,
      }

      setSelectedSlotKey(nextSlotKey)
      setSelectedSlotData(nextSlotData)

      requestAnimationFrame(() => {
        const cellEl = document.querySelector(`[data-slot-key="${nextSlotKey}"]`)
        if (cellEl) {
          const isClassChange = targetSec.id !== currentSec.id
          cellEl.scrollIntoView({
            behavior: "smooth",
            block: isClassChange ? "center" : "nearest",
            inline: "nearest",
          })
        }
      })
    },
    [selectedSlotData, visibleSections, getSectionScheduleAndTeachingPeriods, entries, setupMap]
  )

  // Keyboard navigation & Shortcuts listener adhering to cross-OS standards (Windows & Mac)
  useEffect(() => {
    if (!isAssignMode) return

    const handleKeyDown = (e) => {
      // Don't intercept if an input / textarea is focused or dialog is open
      if (
        e.defaultPrevented ||
        dialogState.isOpen ||
        document.activeElement?.closest('[role="dialog"]') ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)
      ) {
        return
      }

      const isMac = getIsMac()
      const isAnyModifier = e.ctrlKey || e.metaKey

      // 1. Undo: Windows Ctrl+Z | Mac Ã¢Å’Ëœ+Z
      if (isAnyModifier && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault()
        handleUndo()
        return
      }

      // 2. Redo: Windows Ctrl+Y (or Ctrl+Shift+Z) | Mac Ã¢Å’Ëœ+Shift+Z (or Ã¢Å’Ëœ+Y)
      if (
        (isAnyModifier && e.shiftKey && e.key.toLowerCase() === "z") ||
        (isAnyModifier && e.key.toLowerCase() === "y")
      ) {
        e.preventDefault()
        handleRedo()
        return
      }

      // 3. Copy slot: Windows Ctrl+C | Mac Ã¢Å’Ëœ+C
      if (isAnyModifier && !e.shiftKey && e.key.toLowerCase() === "c") {
        if (selectedSlotData?.entry) {
          e.preventDefault()
          setCopiedSlotData(selectedSlotData)
          toast.success(
            `Copied ${selectedSlotData.entry.subject?.name || "slot"}. Press ${isMac ? "Ã¢Å’ËœV" : "Ctrl+V"} to paste.`
          )
        }
        return
      }

      // 4. Paste slot: Windows Ctrl+V | Mac Ã¢Å’Ëœ+V
      if (isAnyModifier && !e.shiftKey && e.key.toLowerCase() === "v") {
        if (copiedSlotData?.entry && selectedSlotData) {
          e.preventDefault()
          handleMoveSlot(copiedSlotData, selectedSlotData, true)
        }
        return
      }

      // 5. Clear slot: Windows Delete | Mac Delete (Ã¢Å’Â« / Backspace)
      if (
        e.key === "Delete" ||
        (isMac && e.key === "Backspace" && !isAnyModifier)
      ) {
        if (selectedSlotData?.entry?.id) {
          e.preventDefault()
          handleUnassignSlot(selectedSlotData.entry.id)
        }
        return
      }

      // 6. Assign / Edit slot: Windows Enter | Mac Return
      if (e.key === "Enter") {
        if (selectedSlotData) {
          e.preventDefault()
          setDialogState({
            isOpen: true,
            cellData: {
              section: selectedSlotData.section,
              day: selectedSlotData.day,
              period: selectedSlotData.period,
              currentEntry: selectedSlotData.entry,
              scheduleDays:
                selectedSlotData.scheduleDays ||
                getSplitDaysForSectionAndDay(selectedSlotData.section, selectedSlotData.day),
              allDays: getAllDaysForSection(selectedSlotData.section),
              timetableId: timetable?.id,
            },
          })
        }
        return
      }

      // 7. Escape: deselect active slot
      if (e.key === "Escape") {
        setSelectedSlotKey(null)
        setSelectedSlotData(null)
        return
      }

      // 8. Tab navigation between teaching slots
      if (e.key === "Tab") {
        e.preventDefault()
        handleArrowNavigation(e.shiftKey ? "ArrowLeft" : "ArrowRight", false)
        return
      }

      // 9. Class jumping shortcut keys: PageDown / PageUp, Cmd/Ctrl+ArrowDown, Cmd/Ctrl+ArrowUp
      if (e.key === "PageDown" || (isAnyModifier && e.key === "ArrowDown")) {
        e.preventDefault()
        handleArrowNavigation("ArrowDown", true)
        return
      }

      if (e.key === "PageUp" || (isAnyModifier && e.key === "ArrowUp")) {
        e.preventDefault()
        handleArrowNavigation("ArrowUp", true)
        return
      }

      // 10. Arrow keys: navigate between teaching timetable slots (and wrap/jump between classes at edges)
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)
      ) {
        e.preventDefault()
        handleArrowNavigation(e.key, false)
        return
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [
    isAssignMode,
    dialogState.isOpen,
    handleUndo,
    handleRedo,
    handleUnassignSlot,
    handleMoveSlot,
    handleArrowNavigation,
    selectedSlotData,
    copiedSlotData,
    timetable,
    getAllDaysForSection,
    getSplitDaysForSectionAndDay,
  ])

  const selectSlot = useCallback((slotKey, slotData) => {
    if (!isAssignMode) return
    setSelectedSlotKey(slotKey)
    setSelectedSlotData(slotData || null)
  }, [isAssignMode])

  const openAssignment = useCallback((cell) => {
    if (!isAssignMode) return
    setDialogState({
      isOpen: true,
      cellData: {
        ...cell,
        scheduleDays: cell.scheduleDays || getSplitDaysForSectionAndDay(cell.section, cell.day),
        allDays: getAllDaysForSection(cell.section),
        timetableId: timetable?.id,
      },
    })
  }, [isAssignMode, getSplitDaysForSectionAndDay, getAllDaysForSection, timetable?.id])

  const quickUnassign = useCallback((entry, section, context) =>
    handleUnassignSlot(entry.id, section?.id || entry.section_id, context, entry),
  [handleUnassignSlot])

  // LOADING SKELETON
  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse p-4">
        {[1, 2].map((i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="h-8 w-60 rounded-xl" />
            <div className="space-y-4">
              <Skeleton className="h-64 w-full rounded-2xl" />
              <Skeleton className="h-64 w-full rounded-2xl" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  // ERROR STATE
  if (isError) {
    return (
      <div className="py-16 text-center space-y-4 max-w-md mx-auto">
        <div className="size-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
          <AlertTriangle className="size-7" />
        </div>
        <h3 className="text-lg font-bold text-foreground">Failed to load timetable</h3>
        <p className="text-xs text-muted-foreground">
          There was an error communicating with the server. Please check your connection and retry.
        </p>
        <Button onClick={onRetry} variant="outline" className="gap-2">
          <RefreshCw className="size-4" />
          Retry
        </Button>
      </div>
    )
  }

  // EMPTY STATE: NO TIMETABLE
  if (!timetable) {
    return (
      <div className="py-20 text-center space-y-4 max-w-md mx-auto">
        <div className="size-16 rounded-3xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
          <CalendarDays className="size-8" />
        </div>
        <h3 className="text-xl font-bold text-foreground">No Timetable Found</h3>
        <p className="text-sm text-muted-foreground">
          Get started by creating your first timetable draft or copying from an existing schedule.
        </p>
        {onCreateNewTimetable && <Button onClick={onCreateNewTimetable} className="gap-2">
          <Plus className="size-4" />
          Create New Timetable
        </Button>}
      </div>
    )
  }

  // EMPTY STATE: NO BELL SETUPS CONFIGURED
  if (setups.length === 0) {
    return (
      <div className="py-20 text-center space-y-4 max-w-md mx-auto">
        <div className="size-16 rounded-3xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto">
          <Clock className="size-8" />
        </div>
        <h3 className="text-xl font-bold text-foreground">No Bell Schedule Configured</h3>
        <p className="text-sm text-muted-foreground">
          Before classes can be scheduled, define your school's period timings, durations, and break schedules.
        </p>
        {onOpenBellSetup && <Button onClick={onOpenBellSetup} className="gap-2 bg-amber-600 hover:bg-amber-700 text-white">
          <Clock className="size-4" />
          Set Bell Timings
        </Button>}
      </div>
    )
  }

  // EMPTY STATE: SEARCH / FILTER RETURNED 0 MATCHES
  if (filteredWings.length === 0) {
    return (
      <div className="py-20 text-center space-y-3 max-w-sm mx-auto">
        <div className="size-12 rounded-2xl bg-muted flex items-center justify-center mx-auto text-muted-foreground">
          <FilterX className="size-6" />
        </div>
        <h4 className="font-bold text-base text-foreground">No matching classes or slots</h4>
        <p className="text-xs text-muted-foreground">
          No classes match your search "{searchQuery}" or active filters. Try broadening your criteria.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-20">
      {/* WING GROUPS */}
      {filteredWings.map((wing) => {
        return (
          <div key={wing.id} id={`wing-group-${wing.id}`} className="space-y-4">
            {/* CLASS CARDS IN WING (Wing section header removed completely) */}
            <div className="space-y-5">
              {wing.classes?.map((cls) => {
                return (
                  <div key={cls.id} id={`class-group-${cls.id}`} className="space-y-4 scroll-mt-32 sm:scroll-mt-36">
                    {cls.sections?.map((section) => {
                      const secSetup = setupForSection(section, setups)
                      const secEntries = entriesBySection.get(section.id) || EMPTY_ITEMS

                      return (
                        <VirtualizedTimetableBlock
                          key={section.id}
                          id={`class-section-${section.id}`}
                          eager={section === filteredWings[0]?.classes?.[0]?.sections?.[0]}
                          estimatedHeight={Math.max(260, 64 + scheduleGroups(secSetup).reduce((height, group) => height + 40 + group.days.length * (density === "compact" ? 40 : 48), 0))}
                          keepMounted={selectedSlotKey?.startsWith(section.id + "_") || dialogState.cellData?.section?.id === section.id}
                        >
                          <ClassWiseCard
                            section={section}
                            className={cls.name}
                            wingName={wing.name}
                            setup={secSetup}
                            placements={timetableData.lecture_plan?.placements}
                            entries={secEntries}
                            conflictMap={conflictMap}
                            isAssignMode={isAssignMode}
                            selectedSlot={selectedSlotKey?.startsWith(section.id + "_") ? selectedSlotKey : null}
                            copiedSlot={copiedSlotData}
                            onSelectSlot={selectSlot}
                            onOpenAssignDialog={openAssignment}
                            onQuickUnassign={quickUnassign}
                            onMoveSlot={handleMoveSlot}
                            density={density}
                            zoom={zoom}
                            searchQuery={searchQuery}
                            unassignedOnly={unassignedOnly}
                            conflictsOnly={conflictsOnly}
                          />
                        </VirtualizedTimetableBlock>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {/* JUMP TO CLASS RAIL */}
      <JumpToRail classes={flattenedClasses} />

      {/* SLOT ASSIGNMENT DIALOG */}
      {dialogState.isOpen && (
        <ErrorBoundary>
          <LecturePlannerDialog key={[dialogState.cellData.section?.id, dialogState.cellData.day, dialogState.cellData.period?.id].join(":")}
            data={timetableData} cell={dialogState.cellData} panel={Boolean(dialogState.cellData.currentEntry?.placement_id)}
            onClose={() => setDialogState({isOpen:false,cellData:null})}
            renderAssignment={dialogState.cellData.currentEntry?.placement_id ? undefined : (groupPanel, preferGroup, groupBusy) => <SlotAssignmentDialog canManageSchool={canManageSchool}
            groupPanel={dialogState.cellData.currentEntry ? null : groupPanel}
            preferGroup={preferGroup}
            groupBusy={groupBusy}
            panel
            isOpen={dialogState.isOpen}
            onClose={() => setDialogState({ isOpen: false, cellData: null })}
            cellData={dialogState.cellData}
            availableSubjects={availableSubjectsForDialog}
            setups={setups}
            eligibleTeachers={eligible_teachers}
            existingEntries={entries}
            allSections={allFlattenedSections}
            periodMap={periodMap}
            onAssign={handleAssignSlot}
            onUnassign={(entryId, secId) =>
              handleUnassignSlot(entryId, secId || dialogState.cellData?.section?.id, {
                day: dialogState.cellData?.day,
                period: dialogState.cellData?.period,
              }, dialogState.cellData?.currentEntry)
            }
            isSubmitting={isAssigningSlot || isRemovingEntry}
            />} />
        </ErrorBoundary>
      )}

      {/* In-app Clear Conflicts Confirmation Dialog */}
      <Dialog
        isOpen={confirmClearDialog.isOpen}
        onOpenChange={(open) => {
          if (!open && !isClearingConflicts) {
            setConfirmClearDialog((prev) => ({ ...prev, isOpen: false }))
          }
        }}
        className="sm:max-w-md p-6"
      >
        <DialogHeader className="space-y-2">
          <div className="flex items-center gap-2 text-destructive">
            <div className="size-8 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="size-4 text-destructive" />
            </div>
            <DialogTitle className="text-base font-semibold text-foreground">
              {confirmClearDialog.title}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed pt-1">
            {confirmClearDialog.message}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="mt-5 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfirmClearDialog((prev) => ({ ...prev, isOpen: false }))}
            disabled={isClearingConflicts}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleExecuteClearConflicts}
            disabled={isClearingConflicts}
            className="gap-1.5"
          >
            {isClearingConflicts ? (
              <>
                <Loader2 className="size-3.5 animate-spin" />
                <span>Clearing...</span>
              </>
            ) : (
              <>
                <Trash2 className="size-3.5" />
                <span>Clear Slots</span>
              </>
            )}
          </Button>
        </DialogFooter>
      </Dialog>

      {/* FLOATING TIMETABLE TOOLTIP */}
      <TimetableTooltip />
    </div>
  )
}

