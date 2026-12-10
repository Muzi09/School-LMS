import { memo } from "react"
import { AlertTriangle, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { classLessonRoomLabel } from "../rooms"
import { format12h } from "../bellTiming/timeUtils"
import { getTimetablePeriodLabel, isNonTeachingPeriod } from "../bellTiming/validators"
import { showTimetableTooltip, hideTimetableTooltip } from "./timetableTooltipState"

/** @typedef {{ id?: string, name?: string, first_name?: string, last_name?: string, email?: string, tag?: string, designation?: string, department?: string }} TimetableTeacher */
/** @typedef {{ id?: string, name: string, code?: string }} TimetableSubject */
/** @typedef {{ id?: string, subject_id: string, name: string, assigned: number, target: number, teacher?: TimetableTeacher }} TimetableSubjectStat */
/** @typedef {{ id: string, class_name?: string, wing_name?: string, name?: string, room_number?: string | null, class_teacher_id?: string, class_teacher_name?: string, class_teacher?: TimetableTeacher, subject_stats?: TimetableSubjectStat[], school_class?: { name: string } }} TimetableSection */
/** @typedef {{ id?: string, label?: string, period_number: number, type?: string, period_type?: string, name?: string, start_time?: string, end_time?: string, is_break?: boolean }} TimetablePeriod */
/** @typedef {{ id: string, days?: string[], periods?: TimetablePeriod[] }} TimetableSchedule */
/** @typedef {{ assigned_section_ids?: string[] | string, applicable_days?: string[] | string, schedules?: TimetableSchedule[], schedules_json?: string, periods?: TimetablePeriod[] }} TimetableSetup */
/** @typedef {{ id: string, class_name?: string, section_name?: string, placement_id?: string, section_id?: string, section?: TimetableSection, subject_id?: string, subject?: TimetableSubject, teacher_user_id?: string, teacher?: TimetableTeacher, period_id?: string, period_number?: number, period?: TimetablePeriod, room_number?: string | null, day_of_week: string }} TimetableEntry */
/** @typedef {{ section: TimetableSection, period: TimetablePeriod, day: string, entry?: TimetableEntry | null, scheduleDays?: string[] }} TimetableSlot */

/**
 * @typedef {object} ClassWiseCellProps
 * @property {TimetableEntry | null} [entry]
 * @property {string} day
 * @property {TimetablePeriod} period
 * @property {TimetableSection} section
 * @property {boolean} [isAssignMode]
 * @property {boolean} [isSelected]
 * @property {boolean} [isCopied]
 * @property {string | null} [conflictInfo]
 * @property {number} [sameDayRepeatCount]
 * @property {boolean} [isHighlighted]
 * @property {boolean} [isDimmed]
 * @property {string} [density]
 * @property {boolean} [isCurrentPeriod]
 * @property {import('react').MouseEventHandler<HTMLDivElement>} [onClick]
 * @property {(event: import('react').MouseEvent<HTMLElement> | import('react').KeyboardEvent<HTMLDivElement>) => void} [onAssignClick]
 * @property {ClassWiseCellProps['onAssignClick']} [onDoubleClick]
 * @property {import('react').MouseEventHandler<HTMLDivElement>} [onContextMenu]
 * @property {(entry: TimetableEntry, section: TimetableSection) => void} [onQuickUnassign]
 * @property {boolean} [draggable]
 * @property {import('react').DragEventHandler<HTMLDivElement>} [onDragStart]
 * @property {import('react').DragEventHandler<HTMLDivElement>} [onDragEnd]
 * @property {import('react').DragEventHandler<HTMLDivElement>} [onDragOver]
 * @property {import('react').DragEventHandler<HTMLDivElement>} [onDragLeave]
 * @property {import('react').DragEventHandler<HTMLDivElement>} [onDrop]
 */

function activateAssignmentCell(event, openAssignment) {
  if (event.target !== event.currentTarget || !["Enter", " "].includes(event.key)) return
  event.preventDefault()
  if (event.key === "Enter" && openAssignment) {
    hideTimetableTooltip()
    openAssignment(event)
    return
  }
  event.currentTarget.click()
}

export const ClassWiseCell = memo(function ClassWiseCell(/** @type {ClassWiseCellProps} */ {
  entry = null,
  day,
  period,
  section,
  isAssignMode = false,
  isSelected = false,
  isCopied = false,
  conflictInfo = null,
  sameDayRepeatCount = 1,
  isHighlighted = false,
  isDimmed = false,
  density = "comfortable", // 'comfortable' | 'compact'
  isCurrentPeriod = false,
  onClick,
  onAssignClick,
  onDoubleClick,
  onContextMenu,
  onQuickUnassign,
  draggable = false,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}) {
  const isOccupied = Boolean(entry)
  const isBreak = Boolean(period?.is_break)

  const startTimeFmt = period?.start_time ? format12h(period.start_time) : ""
  const endTimeFmt = period?.end_time ? format12h(period.end_time) : ""
  const timeRange = startTimeFmt && endTimeFmt ? `${startTimeFmt} – ${endTimeFmt}` : ""
  const timePart = timeRange ? ` (${timeRange})` : ""

  const rawLabel = typeof period?.label === "string" ? period.label.trim() : ""
  const pType = (period?.type || period?.period_type || (period?.is_break ? "RECESS" : "CLASS")).toUpperCase()

  // Fast-path: Skip heavy regex checks for standard teaching class periods (95%+ of grid cells)
  const isFastClass =
    !isBreak &&
    (pType === "CLASS" || pType === "TEACHING") &&
    (!rawLabel || !/^(recess|break|assembly|activity|extra|[RAE]\d)/i.test(rawLabel))

  let isNonTeachingSlot = false
  let isRecessType = false
  let isActivityType = false
  let isAssemblyType = false
  let fullBodyLabel = ""

  if (!isFastClass) {
    isRecessType =
      pType === "RECESS" ||
      pType === "BREAK" ||
      pType.includes("RECESS") ||
      pType.includes("BREAK") ||
      isBreak ||
      /^recess/i.test(rawLabel) ||
      /^break/i.test(rawLabel) ||
      /^r\d*$/i.test(rawLabel)

    isActivityType =
      pType === "ACTIVITY" ||
      pType === "EXTRA_CURRICULAR" ||
      pType === "EXTRA-CURRICULAR" ||
      pType.includes("ACTIV") ||
      pType.includes("EXTRA") ||
      pType.includes("CURRICUL") ||
      /^(activity|extra-curricular|extracurricular)/i.test(rawLabel) ||
      /^e\d*$/i.test(rawLabel)

    isAssemblyType =
      pType === "ASSEMBLY" ||
      pType.includes("ASSEMBL") ||
      /^assembly/i.test(rawLabel) ||
      /^a\d*$/i.test(rawLabel)

    fullBodyLabel = getTimetablePeriodLabel(period)
    isNonTeachingSlot = isBreak || isRecessType || isActivityType || isAssemblyType || isNonTeachingPeriod(period)
  }

  const periodLabel = fullBodyLabel || (period?.period_number != null ? `P${period.period_number}` : "Period")

  if (isNonTeachingSlot) {
    const slotLabel = isRecessType
      ? (fullBodyLabel || "Recess")
      : isActivityType
      ? (fullBodyLabel || "Extra-curricular")
      : isAssemblyType
      ? (fullBodyLabel || "Assembly")
      : (fullBodyLabel || "Break")

    const slotTooltip = `${slotLabel} • ${day}${timePart}`
    return (
      <div
        className={cn(
          "h-full w-full min-w-0 flex items-center justify-center select-none",
          "bg-muted/30 dark:bg-muted/15 text-muted-foreground",
          density === "compact" ? "min-h-[38px] py-1 px-1" : "min-h-[44px] py-1.5 px-1.5"
        )}
        onMouseEnter={(e) => showTimetableTooltip(slotTooltip, e.currentTarget)}
        onMouseLeave={hideTimetableTooltip}
        aria-label={slotTooltip}
      >
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70 truncate px-1">
          {slotLabel}
        </span>
      </div>
    )
  }

  // Occupied Slot
  if (isOccupied) {
    const subjectName = entry?.subject?.name || "Subject"
    const subjectCode = entry?.subject?.code || ""
    const fallbackTeacherName = !entry?.teacher?.name && section?.subject_stats && entry?.subject?.id
      ? section.subject_stats.find((s) => s.subject_id === entry.subject.id || s.id === entry.subject.id)?.teacher?.name
      : null
    const teacherName = entry?.teacher?.name || fallbackTeacherName || "Unassigned"
    const roomLabel = classLessonRoomLabel(entry, section)
    const hasTeacher = Boolean(entry?.teacher?.name || fallbackTeacherName)

    const repeatInfo = sameDayRepeatCount >= 2 ? ` • Scheduled ${sameDayRepeatCount}x` : ""
    const tooltipText = `${subjectName}${subjectCode ? ` (${subjectCode})` : ""} • ${teacherName}${roomLabel ? " • " + roomLabel : ""} • ${day} ${periodLabel}${timePart}${repeatInfo}${conflictInfo ? ` • ${conflictInfo}` : ""}${isAssignMode ? " • Click to edit" : ""}`

    return (
      <div
        role={isAssignMode ? "button" : undefined}
        tabIndex={isAssignMode ? 0 : undefined}
        aria-label={isAssignMode ? `${subjectName}, ${teacherName}, ${roomLabel ? roomLabel + ", " : ""}${day}, ${periodLabel}. Edit assignment.` : tooltipText}
        onKeyDown={isAssignMode ? (event) => activateAssignmentCell(event, onDoubleClick) : undefined}
        onClick={(e) => {
          hideTimetableTooltip()
          if (isAssignMode) onClick?.(e)
        }}
        onDoubleClick={(e) => {
          hideTimetableTooltip()
          if (isAssignMode) onDoubleClick?.(e)
        }}
        onContextMenu={isAssignMode ? onContextMenu : undefined}
        draggable={isAssignMode && draggable}
        onDragStart={(e) => {
          hideTimetableTooltip()
          if (isAssignMode) onDragStart?.(e)
        }}
        onDragEnd={(e) => {
          if (isAssignMode) onDragEnd?.(e)
        }}
        onDragOver={isAssignMode ? onDragOver : undefined}
        onDragLeave={isAssignMode ? onDragLeave : undefined}
        onDrop={isAssignMode ? onDrop : undefined}
        onMouseEnter={(e) => showTimetableTooltip(tooltipText, e.currentTarget)}
        onMouseLeave={hideTimetableTooltip}
        className={cn(
          "group relative flex items-center justify-start h-full w-full min-w-0 select-none text-left",
          density === "compact" ? "min-h-[38px] py-1 px-2 text-[11px]" : "min-h-[44px] py-1.5 px-2.5 text-xs",
          // Clean card cell background
          "bg-card",
          // Only show hover effects and interactive cursor when edit mode is ON
          isAssignMode ? "hover:bg-muted/40 cursor-pointer active:cursor-grab transition-colors" : "cursor-default",
          // Status rings / borders (only active when edit mode is ON, except current period/conflict)
          conflictInfo
            ? "bg-destructive/10 text-destructive ring-1 ring-inset ring-destructive/60"
            : (isAssignMode && isSelected)
            ? "ring-2 ring-primary ring-inset bg-primary/5"
            : (isAssignMode && isCopied)
            ? "ring-2 ring-dashed ring-amber-500 ring-inset"
            : "",
          isCurrentPeriod && "ring-2 ring-emerald-500/80 ring-inset",
          isHighlighted && "ring-2 ring-amber-400 ring-inset bg-amber-50/70 dark:bg-amber-950/40",
          isDimmed && "opacity-35 grayscale-30"
        )}
      >
        <div className="flex flex-col items-start justify-center min-w-0 w-full text-left leading-tight">
          <div className="flex items-center justify-between gap-1 w-full min-w-0">
            <span className="font-semibold text-foreground truncate">
              {subjectName}
            </span>
            <div className="flex items-center gap-1 shrink-0 ml-1">
              {sameDayRepeatCount >= 2 && !conflictInfo && (
                <span
                  className="px-1 py-0.2 rounded text-[9px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 shrink-0"
                  title={`${subjectName} is scheduled ${sameDayRepeatCount} times on this day`}
                >
                  {sameDayRepeatCount}x
                </span>
              )}
              {conflictInfo && (
                <span title={conflictInfo}>
                  <AlertTriangle className="size-3.5 text-destructive shrink-0" />
                </span>
              )}
            </div>
          </div>
          <span className={cn("text-muted-foreground font-normal truncate w-full mt-0.5", !hasTeacher && "italic opacity-60")}>
            {teacherName}
          </span>
          {roomLabel && (
            <span className="mt-0.5 max-w-full break-words text-[11px] text-muted-foreground">{roomLabel}</span>
          )}
        </div>

        {/* Quick Unassign 'X' button on hover (in Edit/Assign mode) */}
        {isAssignMode && (
          <button
            type="button"
            title="Unassign slot"
            onClick={(e) => {
              e.stopPropagation()
              hideTimetableTooltip()
              onQuickUnassign?.(entry, section)
            }}
            className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-all p-0.5 rounded-full bg-background/95 hover:bg-destructive text-muted-foreground hover:text-destructive-foreground border border-border/80 hover:border-destructive shadow-xs size-4 flex items-center justify-center cursor-pointer z-10"
          >
            <X className="size-2.5" />
          </button>
        )}
      </div>
    )
  }

  // Unassigned Slot (Only for teaching Class periods)
  const unassignedTooltip = `Unassigned • ${day} ${periodLabel}${timePart}${isAssignMode ? " • Click to assign" : ""}`

  return (
    <div
      role={isAssignMode ? "button" : undefined}
      tabIndex={isAssignMode ? 0 : undefined}
      aria-label={isAssignMode ? `${day}, ${periodLabel}. Assign lesson.` : unassignedTooltip}
      onKeyDown={isAssignMode ? (event) => activateAssignmentCell(event, onAssignClick || onDoubleClick) : undefined}
      onClick={(e) => {
        hideTimetableTooltip()
        if (isAssignMode) onClick?.(e)
      }}
      onDoubleClick={(e) => {
        hideTimetableTooltip()
        if (isAssignMode) (onAssignClick || onDoubleClick)?.(e)
      }}
      onContextMenu={isAssignMode ? onContextMenu : undefined}
      onDragOver={isAssignMode ? onDragOver : undefined}
      onDragLeave={isAssignMode ? onDragLeave : undefined}
      onDrop={isAssignMode ? onDrop : undefined}
      onMouseEnter={(e) => showTimetableTooltip(unassignedTooltip, e.currentTarget)}
      onMouseLeave={hideTimetableTooltip}
      className={cn(
        "group relative flex items-center justify-center h-full w-full min-w-0 select-none",
        density === "compact" ? "min-h-[38px] py-1 px-1 text-[11px]" : "min-h-[44px] py-1.5 px-1.5 text-xs",
        // Diagonal hatch pattern matching screenshot
        "[background-image:repeating-linear-gradient(45deg,transparent,transparent_6px,color-mix(in_oklch,var(--foreground)_6%,transparent)_6px,color-mix(in_oklch,var(--foreground)_6%,transparent)_12px)]",
        // Only show hover effect and pointer when edit mode is ON
        isAssignMode
          ? "hover:[background-image:repeating-linear-gradient(45deg,transparent,transparent_6px,color-mix(in_oklch,var(--foreground)_10%,transparent)_6px,color-mix(in_oklch,var(--foreground)_10%,transparent)_12px)] cursor-pointer hover:border-primary/50 transition-colors"
          : "cursor-default",
        isAssignMode && isSelected && "ring-2 ring-primary ring-inset",
        isHighlighted && "ring-2 ring-amber-400 ring-inset bg-amber-50/40 dark:bg-amber-950/20",
        isDimmed && "opacity-35 grayscale-30"
      )}
    >
      {/* Unassigned Pill Badge matching screenshot */}
      <span
        className={cn(
          "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium border border-border/70 bg-background text-muted-foreground/80 shadow-2xs whitespace-nowrap",
          isAssignMode && "group-hover:hidden",
          isAssignMode && isSelected && "hidden"
        )}
      >
        <span aria-hidden="true" className="size-2.5 rounded-full border border-dashed border-current opacity-65" />
        <span>Unassigned</span>
      </span>

      {isAssignMode && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            hideTimetableTooltip()
            onAssignClick?.(e)
          }}
          className={cn(
            "items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border border-primary/70 bg-background text-primary shadow-xs hover:bg-primary hover:text-primary-foreground transition-all cursor-pointer z-10",
            isSelected ? "inline-flex" : "hidden group-hover:inline-flex"
          )}
        >
          <span aria-hidden="true" className="inline-block w-3 text-center text-sm leading-none">+</span>
          <span>Assign</span>
        </button>
      )}
    </div>
  )
})
