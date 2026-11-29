import { useLayoutEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { getSubjectTheme } from "../subjectTheme"
import { getShortSubjectName, isAcademicSubject } from "../subjectShortName"

export function SubjectAllocations({ stats, teacherView = false }) {
  const { academic, nonAcademic } = useMemo(() => ({
    academic: (stats || []).filter(isAcademicSubject),
    nonAcademic: (stats || []).filter(item => !isAcademicSubject(item)),
  }), [stats])
  const nonAcademicFirst = teacherView && academic.length === 0
  const primary = nonAcademicFirst ? nonAcademic : academic
  const activities = nonAcademicFirst ? [] : nonAcademic
  const allocationsRef = useRef(null)
  const [firstRowCount, setFirstRowCount] = useState(Infinity)
  const visibleCount = Math.min(firstRowCount, primary.length)

  useLayoutEffect(() => {
    const allocations = allocationsRef.current
    if (!allocations || !primary.length) return

    const firstRow = allocations.firstElementChild
    const label = firstRow.firstElementChild
    const tokens = allocations.querySelectorAll("[data-primary-allocation]")
    const fitPrimaryAllocations = () => {
      const gap = parseFloat(getComputedStyle(firstRow).columnGap) || 0
      let width = label.getBoundingClientRect().width
      let count = 0
      for (const token of tokens) {
        width += gap + token.getBoundingClientRect().width
        if (count > 0 && width > firstRow.clientWidth) break
        count += 1
      }
      setFirstRowCount(count)
    }

    fitPrimaryAllocations()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(fitPrimaryAllocations)
    observer.observe(allocations)
    observer.observe(label)
    tokens.forEach(token => observer.observe(token))
    return () => observer.disconnect()
  }, [primary, visibleCount])

  if (!primary.length && !activities.length) return null

  const labelClass = "shrink-0 select-none text-[10px] font-bold uppercase tracking-wider text-muted-foreground/70"
  const rowClass = "flex min-h-3 items-center gap-3 overflow-x-auto scrollbar-none"

  const tokenKey = item => item.section ? `${item.section.id}/${item.subject_id}` : item.subject_id

  return (
    <div ref={allocationsRef} className="col-span-2 col-start-1 row-start-2 flex min-w-0 flex-col gap-1 md:col-span-1 md:col-start-2 md:row-start-1 md:border-l md:border-border/50 md:pl-2">
      <div className={rowClass}>
        {primary.length > 0 && <span className={labelClass}>{nonAcademicFirst ? "Non Acad" : "Acad"} :</span>}
        {primary.slice(0, visibleCount).map(item => (
          <AllocationToken key={tokenKey(item)} item={item} academic={!nonAcademicFirst} primary />
        ))}
      </div>
      {(visibleCount < primary.length || activities.length > 0) && (
        <div className={rowClass}>
          {primary.slice(visibleCount).map(item => (
            <AllocationToken key={tokenKey(item)} item={item} academic={!nonAcademicFirst} primary />
          ))}
          {activities.length > 0 && (
            <span className={cn(labelClass, visibleCount < primary.length && "ml-1 border-l border-border/50 pl-3")}>
              Non Acad :
            </span>
          )}
          {activities.map(item => (
            <AllocationToken key={tokenKey(item)} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}

function AllocationToken({ item, academic = false, primary = false }) {
  const isOver = item.assigned > item.target
  const isMet = item.assigned === item.target

  return (
    <span
      data-primary-allocation={primary || undefined}
      className="inline-flex shrink-0 select-none items-center gap-1 whitespace-nowrap text-[11px] leading-none"
    >
      {academic ? (
        <span className={cn("size-1.5 shrink-0 rounded-full", isOver ? "bg-amber-500" : isMet ? "bg-emerald-500" : getSubjectTheme(item.name).dot)} />
      ) : (
        <span className={cn("shrink-0 text-[9px] font-bold leading-none", isOver ? "text-amber-500" : isMet ? "text-emerald-500" : "text-amber-600/90 dark:text-amber-400/90")}>✦</span>
      )}
      <span className={cn("font-normal text-muted-foreground/90 transition-colors hover:text-foreground/90", isOver && "font-medium text-amber-700 dark:text-amber-300")}>
        {item.classLabel && `${item.classLabel} - `}{getShortSubjectName(item.name, item.code)}
      </span>
      <span className={cn("font-mono text-[10px] text-muted-foreground/75", isOver && "font-semibold text-amber-700 dark:text-amber-300")}>
        {item.assigned || 0}/{item.target || 0}
      </span>
    </span>
  )
}
