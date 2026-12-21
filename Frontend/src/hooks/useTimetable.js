import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  getTimetableApi,
  createTimetableEntryApi,
  updateTimetableEntryApi,
  deleteTimetableEntryApi,
  getPeriodsApi,
  createPeriodApi,
  updatePeriodApi,
  deletePeriodApi,
  getEligibleTeachersApi,
  getSchoolClassesApi,
  getTeacherScheduleApi,
  getFreeTeachersApi,
  getMasterTimetableApi,
  getTimetableInsightsApi,
  // Redeveloped multi-timetable & setups
  listTimetablesApi,
  getActiveTimetableApi,
  createTimetableApi,
  updateTimetableApi,
  activateTimetableApi,
  getTimetablePublishDiffApi,
  publishTimetableApi,
  duplicateTimetableApi,
  deleteTimetableApi,
  listSetupsApi,
  batchSaveSetupsApi,
  getClassWiseTimetableApi,
  checkConflictApi,
  bulkAssignSlotApi,
  moveLessonApi,
  exportTimetableExcelApi,
} from "@/api/timetableService"

export const timetableKeys = {
  all: ["timetable"],
  classes: () => ["school-classes"],
  periods: () => ["timetable-periods"],
  teachers: () => ["timetable-teachers"],
  grid: (sectionId) => ["timetable", "grid", sectionId],
  teacherSchedule: (teacherId) => ["timetable", "teacher", teacherId],
  freeTeachers: (day) => ["timetable", "free-teachers", day || "all"],
  master: () => ["timetable", "master"],
  insights: () => ["timetable", "insights"],

  // New keys
  timetables: () => ["timetable", "list"],
  activeTimetable: () => ["timetable", "active"],
  setups: (timetableId) => ["timetable", "setups", timetableId],
  publishDiff: () => ["timetable", "publish-diff"],
  draftWrites: () => ["timetable", "draft-write"],
  classWise: (timetableId, wingId) => ["timetable", "class-wise", timetableId || "active", wingId || "all"],
}

/**
 * Fetch all configured classes with sections for the school.
 */
export function useSchoolClasses() {
  return useQuery({
    queryKey: timetableKeys.classes(),
    queryFn: getSchoolClassesApi,
    staleTime: 5 * 60 * 1000,
  })
}

/**
 * Fetch school periods sorted by period_number.
 */
export function usePeriods() {
  return useQuery({
    queryKey: timetableKeys.periods(),
    queryFn: getPeriodsApi,
    staleTime: 60 * 1000,
  })
}

/**
 * Fetch eligible active teaching staff.
 */
export function useEligibleTeachers() {
  return useQuery({
    queryKey: timetableKeys.teachers(),
    queryFn: getEligibleTeachersApi,
    staleTime: 60 * 1000,
  })
}

/**
 * Fetch weekly timetable grid for a specific section.
 */
export function useTimetable(sectionId) {
  return useQuery({
    queryKey: timetableKeys.grid(sectionId),
    queryFn: () => getTimetableApi(sectionId),
    enabled: Boolean(sectionId),
  })
}

/**
 * Fetch weekly timetable schedule for a specific teacher.
 */
export function useTeacherSchedule(teacherId) {
  return useQuery({
    queryKey: timetableKeys.teacherSchedule(teacherId),
    queryFn: () => getTeacherScheduleApi(teacherId),
    enabled: Boolean(teacherId),
    staleTime: 30 * 1000,
  })
}

/**
 * Fetch free vs occupied teacher availability across intervals.
 */
export function useFreeTeachers(dayOfWeek = null) {
  return useQuery({
    queryKey: timetableKeys.freeTeachers(dayOfWeek),
    queryFn: () => getFreeTeachersApi(dayOfWeek),
    staleTime: 30 * 1000,
  })
}

/**
 * Fetch master timetable for all classes and sections.
 */
export function useMasterTimetable() {
  return useQuery({
    queryKey: timetableKeys.master(),
    queryFn: getMasterTimetableApi,
    staleTime: 30 * 1000,
  })
}

/**
 * Fetch timetable status & insights metrics.
 */
export function useTimetableInsights() {
  return useQuery({
    queryKey: timetableKeys.insights(),
    queryFn: getTimetableInsightsApi,
    staleTime: 30 * 1000,
  })
}

// =========================================================================
// Multi-Timetable Hooks
// =========================================================================

export function useTimetables() {
  return useQuery({
    queryKey: timetableKeys.timetables(),
    queryFn: listTimetablesApi,
    staleTime: 30 * 1000,
  })
}

export function useActiveTimetable() {
  return useQuery({
    queryKey: timetableKeys.activeTimetable(),
    queryFn: getActiveTimetableApi,
    staleTime: 30 * 1000,
  })
}

export function useCreateTimetable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: createTimetableApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useUpdateTimetable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (/** @type {{ timetableId: string, payload: Record<string, unknown> }} */ { timetableId, payload }) => updateTimetableApi(timetableId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useActivateTimetable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (timetableId) => activateTimetableApi(timetableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useTimetablePublishDiff(timetableId, options = {}) {
  return useQuery({
    queryKey: [...timetableKeys.publishDiff(), timetableId],
    queryFn: () => getTimetablePublishDiffApi(timetableId),
    enabled: Boolean(timetableId) && (options.enabled !== undefined ? options.enabled : true),
    staleTime: 0,
  })
}

export function usePublishTimetable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (/** @type {{ timetableId: string, expectedVersion: number }} */ { timetableId, expectedVersion }) => publishTimetableApi(timetableId, expectedVersion),
    onSuccess: (_, { timetableId }) => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable() })
      queryClient.invalidateQueries({ queryKey: ["timetable", "published"] })
      queryClient.invalidateQueries({ queryKey: ["timetable", "publish-diff", timetableId] })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useDuplicateTimetable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (/** @type {{ timetableId: string, name?: string }} */ { timetableId, name }) => duplicateTimetableApi(timetableId, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useDeleteTimetable() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (timetableId) => deleteTimetableApi(timetableId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

// =========================================================================
// Setups & Bell Schedule Hooks
// =========================================================================

export function useSetups(timetableId, options = {}) {
  return useQuery({
    queryKey: timetableKeys.setups(timetableId),
    queryFn: () => listSetupsApi(timetableId),
    enabled: Boolean(timetableId),
    staleTime: 30 * 1000,
    ...options,
  })
}

export function useBatchSaveSetups() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: timetableKeys.draftWrites(),
    mutationFn: batchSaveSetupsApi,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.setups(variables.timetable_id) })
      queryClient.invalidateQueries({ queryKey: [...timetableKeys.publishDiff(), variables.timetable_id] })
      queryClient.invalidateQueries({ queryKey: ["timetable", "class-wise"] })
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.insights() })
    },
  })
}

// =========================================================================
// Class-Wise Perspective Hooks
// =========================================================================

export function useClassWiseTimetable({ timetableId = null, wingId = null } = {}) {
  return useQuery({
    queryKey: timetableKeys.classWise(timetableId, wingId),
    queryFn: () => getClassWiseTimetableApi({ timetableId, wingId }),
    staleTime: 5 * 1000,
    refetchOnMount: "always",
  })
}

export function useCheckConflict() {
  return useMutation({
    mutationFn: (payload) => checkConflictApi(payload),
  })
}

// Helper for optimistic bulk assignment in class-wise timetable
function applyOptimisticBulkAssign(oldData, payload) {
  if (!oldData || !Array.isArray(oldData.entries)) return oldData

  const applyDays = new Set(
    (payload.apply_days && payload.apply_days.length > 0
      ? payload.apply_days
      : [payload.day_of_week]
    ).map((d) => String(d).toUpperCase())
  )

  // The server resolves each destination against its own bell schedule.
  // Project only single-slot writes until multi-slot results are returned.
  if (applyDays.size > 1 || !applyDays.has(payload.day_of_week) || payload.scope === "CLASS_SECTIONS") return oldData

  const targetSectionIds = new Set()
  if (payload.scope === "CLASS_SECTIONS" && payload._section?.class_id) {
    for (const w of oldData.wings || []) {
      for (const c of w.classes || []) {
        if (String(c.id) === String(payload._section.class_id)) {
          for (const s of c.sections || []) {
            targetSectionIds.add(String(s.id))
          }
        }
      }
    }
  }
  if (targetSectionIds.size === 0 && payload.section_id) {
    targetSectionIds.add(String(payload.section_id))
  }

  const isUnassign = !payload.subject_id

  // 1. Filter out existing entries that match (section_id, day, period_id)
  const updatedEntries = oldData.entries.filter((e) => {
    const isTargetSection = targetSectionIds.has(String(e.section_id))
    const isTargetDay = applyDays.has(String(e.day_of_week).toUpperCase())
    const isTargetPeriod = String(e.period_id) === String(payload.period_id)
    return !(isTargetSection && isTargetDay && isTargetPeriod)
  })

  // 2. If assigning, append optimistic entries
  if (!isUnassign) {
    for (const secId of targetSectionIds) {
      let resolvedSection = payload._section
      if (!resolvedSection || String(resolvedSection.id) !== String(secId)) {
        for (const w of oldData.wings || []) {
          for (const c of w.classes || []) {
            for (const s of c.sections || []) {
              if (String(s.id) === String(secId)) {
                resolvedSection = { ...s, class_name: c.name, wing_name: w.name }
                break
              }
            }
            if (resolvedSection) break
          }
          if (resolvedSection) break
        }
      }

      const allocatedTeacher =
        payload._optimisticTeacher ||
        payload.teacher ||
        resolvedSection?.subject_stats?.find((s) => String(s.subject_id || s.id) === String(payload.subject_id))?.teacher ||
        null

      const allocatedTeacherId =
        payload.teacher_user_id ||
        allocatedTeacher?.id ||
        resolvedSection?.subject_stats?.find((s) => String(s.subject_id || s.id) === String(payload.subject_id))?.teacher_id ||
        null

      for (const day of applyDays) {
        updatedEntries.push({
          id: `opt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          school_id: oldData.timetable?.school_id,
          timetable_id: payload.timetable_id,
          section_id: secId,
          section: resolvedSection
            ? {
                id: resolvedSection.id,
                name: resolvedSection.name,
                class_id: resolvedSection.class_id,
                class_name: resolvedSection.class_name || resolvedSection.school_class?.name || "",
                room_number: resolvedSection.room_number || null,
              }
            : null,
          period_id: payload.period_id,
          period_number: payload._optimisticPeriod?.period_number || payload.period?.period_number || 0,
          day_of_week: day,
          subject_id: payload.subject_id,
          room_number: resolvedSection?.subject_stats?.find(s => String(s.subject_id || s.id) === String(payload.subject_id))?.room_number ?? resolvedSection?.room_number ?? null,
          teacher_user_id: allocatedTeacherId,
          subject: payload._optimisticSubject || payload.subject || null,
          teacher: allocatedTeacher,
          period: payload._optimisticPeriod || payload.period || null,
        })
      }
    }
  }

  // 3. Recalculate section assigned_slots, unassigned_slots & subject_stats in wings
  const updatedWings = (oldData.wings || []).map((wing) => ({
    ...wing,
    classes: (wing.classes || []).map((cls) => ({
      ...cls,
      sections: (cls.sections || []).map((sec) => {
        if (!targetSectionIds.has(String(sec.id))) return sec

        const secEntries = updatedEntries.filter((e) => String(e.section_id) === String(sec.id))
        const assignedSlots = secEntries.length
        const totalSlots = sec.total_slots || 30
        const unassignedSlots = Math.max(0, totalSlots - assignedSlots)

        const subCounts = new Map()
        for (const e of secEntries) {
          if (e.subject_id) {
            subCounts.set(String(e.subject_id), (subCounts.get(String(e.subject_id)) || 0) + 1)
          }
        }

        const updatedSubjectStats = (sec.subject_stats || []).map((stat) => {
          const cnt = subCounts.get(String(stat.subject_id)) || 0
          const target = stat.target || (stat.is_academic ? 6 : 3)
          return {
            ...stat,
            assigned: cnt,
            status: cnt === target ? "normal" : cnt < target ? "under" : "over",
          }
        })

        return {
          ...sec,
          assigned_slots: assignedSlots,
          unassigned_slots: unassignedSlots,
          subject_stats: updatedSubjectStats,
        }
      }),
    })),
  }))

  return {
    ...oldData,
    entries: updatedEntries,
    wings: updatedWings,
  }
}

// Helper for optimistic delete in class-wise timetable
function applyOptimisticDelete(oldData, /** @type {{ entryId: string, sectionId?: string }} */ { entryId, sectionId }) {
  if (!oldData || !Array.isArray(oldData.entries)) return oldData

  const deletedEntry = oldData.entries.find((e) => String(e.id) === String(entryId))
  const secId = sectionId || deletedEntry?.section_id
  const updatedEntries = oldData.entries.filter((e) => String(e.id) !== String(entryId))

  if (!secId) {
    return { ...oldData, entries: updatedEntries }
  }

  const updatedWings = (oldData.wings || []).map((wing) => ({
    ...wing,
    classes: (wing.classes || []).map((cls) => ({
      ...cls,
      sections: (cls.sections || []).map((sec) => {
        if (String(sec.id) !== String(secId)) return sec

        const secEntries = updatedEntries.filter((e) => String(e.section_id) === String(sec.id))
        const assignedSlots = secEntries.length
        const totalSlots = sec.total_slots || 30
        const unassignedSlots = Math.max(0, totalSlots - assignedSlots)

        const subCounts = new Map()
        for (const e of secEntries) {
          if (e.subject_id) {
            subCounts.set(String(e.subject_id), (subCounts.get(String(e.subject_id)) || 0) + 1)
          }
        }

        const updatedSubjectStats = (sec.subject_stats || []).map((stat) => {
          const cnt = subCounts.get(String(stat.subject_id)) || 0
          const target = stat.target || (stat.is_academic ? 6 : 3)
          return {
            ...stat,
            assigned: cnt,
            status: cnt === target ? "normal" : cnt < target ? "under" : "over",
          }
        })

        return {
          ...sec,
          assigned_slots: assignedSlots,
          unassigned_slots: unassignedSlots,
          subject_stats: updatedSubjectStats,
        }
      }),
    })),
  }))

  return {
    ...oldData,
    entries: updatedEntries,
    wings: updatedWings,
  }
}

export function useBulkAssignSlot() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationKey: [...timetableKeys.draftWrites(), "bulk-assign-slot"],
    mutationFn: (/** @type {Parameters<typeof bulkAssignSlotApi>[0] & { target_count?: number, _optimisticSubject?: object, _optimisticTeacher?: object }} */ payload) => bulkAssignSlotApi(payload),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ["timetable", "class-wise"] })
      const previousData = queryClient.getQueriesData({ queryKey: ["timetable", "class-wise"] })

      queryClient.setQueriesData({ queryKey: ["timetable", "class-wise"] }, (oldData) =>
        applyOptimisticBulkAssign(oldData, payload)
      )

      return { previousData }
    },
    onError: (err, payload, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data)
        })
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.insights(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all, refetchType: "none" })
    },
    onSettled: () => {
      // Reconcile once after the final mutation, including when it fails.
      if (queryClient.isMutating({ mutationKey: [...timetableKeys.draftWrites(), "bulk-assign-slot"] }) <= 1) {
        queryClient.invalidateQueries({ queryKey: ["timetable", "class-wise"] })
        queryClient.invalidateQueries({ queryKey: timetableKeys.publishDiff() })
      }
    },
  })
}

// =========================================================================
// Slot Mutations
// =========================================================================

export function useCreateTimetableEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: timetableKeys.draftWrites(),
    mutationFn: createTimetableEntryApi,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.grid(variables.section_id), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all, refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.publishDiff() })
    },
  })
}

export function useUpdateTimetableEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: timetableKeys.draftWrites(),
    mutationFn: (/** @type {{ entryId: string, payload: Record<string, unknown>, sectionId?: string }} */ { entryId, payload }) => updateTimetableEntryApi(entryId, payload),
    onSuccess: (_, variables) => {
      if (variables?.sectionId) {
        queryClient.invalidateQueries({ queryKey: timetableKeys.grid(variables.sectionId), refetchType: "none" })
      }
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all, refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.publishDiff() })
    },
  })
}

export function useDeleteTimetableEntry() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationKey: timetableKeys.draftWrites(),
    mutationFn: (/** @type {{ entryId: string, sectionId?: string }} */ { entryId }) => deleteTimetableEntryApi(entryId),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ["timetable", "class-wise"] })
      const previousData = queryClient.getQueriesData({ queryKey: ["timetable", "class-wise"] })

      queryClient.setQueriesData({ queryKey: ["timetable", "class-wise"] }, (oldData) =>
        applyOptimisticDelete(oldData, variables)
      )

      return { previousData }
    },
    onError: (err, variables, context) => {
      if (context?.previousData) {
        context.previousData.forEach(([key, data]) => {
          queryClient.setQueryData(key, data)
        })
      }
    },
    onSuccess: (_, variables) => {
      if (variables?.sectionId) {
        queryClient.invalidateQueries({ queryKey: timetableKeys.grid(variables.sectionId), refetchType: "none" })
      }
      queryClient.invalidateQueries({ queryKey: timetableKeys.timetables(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.activeTimetable(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.insights(), refetchType: "none" })
      queryClient.invalidateQueries({ queryKey: timetableKeys.publishDiff() })
    },
  })
}

export function useCreatePeriod() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) => createPeriodApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.periods() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useUpdatePeriod() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (/** @type {{ periodId: string, payload: Record<string, unknown> }} */ { periodId, payload }) => updatePeriodApi(periodId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.periods() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useDeletePeriod() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (periodId) => deletePeriodApi(periodId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: timetableKeys.periods() })
      queryClient.invalidateQueries({ queryKey: timetableKeys.all })
    },
  })
}

export function useExportTimetableExcel() {
  return useMutation({
    mutationFn: exportTimetableExcelApi,
  })
}


export function useMoveLesson() {
  const client = useQueryClient()
  return useMutation({
    mutationKey: timetableKeys.draftWrites(),
    mutationFn: moveLessonApi,
    onSuccess: () => client.invalidateQueries({ queryKey: timetableKeys.all }),
  })
}
