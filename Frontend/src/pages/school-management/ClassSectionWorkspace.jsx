import { useState, useMemo, useEffect } from "react"
import {
  Plus,
  BookOpen,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Combobox } from "@/components/ui/combobox"
import { Matrix } from "./SchoolTables"
import { eligible, rankedTeachers } from "./schoolWorkspace"
import { cn } from "@/lib/utils"

function SingleClassCard({
  schoolClass,
  wings = [],
  teachers = [],
  teachersUnavailable = false,
  workspace = undefined,
  stats = new Map(),
  onAddSection,
  onManageSubjectsForSection,
  onAssignClassTeacher,
  onAssignSubjectTeacher,
  targetSectionId = null,
  targetSubjectId = null,
  onStopHighlight = null,
}) {
  // Auto scroll to target highlighted subject if redirected from timetable
  useEffect(() => {
    if (targetSectionId && targetSubjectId) {
      const el = document.getElementById(`target-subject-${targetSectionId}-${targetSubjectId}`)
      if (el) {
        el.scrollIntoView({ block: "center", inline: "center" })
      }
    }
  }, [targetSectionId, targetSubjectId])

  const eligibleStaff = useMemo(() => teachers.filter(t => eligible(t, schoolClass, wings)), [teachers, schoolClass, wings])

  const { issues = [], pendingOnly = false, savedCell } = workspace || {}
  const sections = (schoolClass.sections || []).filter(s=>!pendingOnly || issues.some(i=>i.section?.id===s.id))
  const missing = (sec,sub) => issues.some(i=>i.section?.id===sec.id && i.sub?.id===sub.id)
  const currentWing = wings.find((w) => w.id === schoolClass.wing_id)

  function teacherPicker(sec,sub) {
    const target = String(sec.id) === targetSectionId && String(sub.id) === targetSubjectId
    return <Combobox value={String(sub.teacher_id || sub.teacher?.id || "")}
        disabled={teachersUnavailable}
        onValueChange={value => {
          onAssignSubjectTeacher?.(sec.id, sub.id, value || null)
          if (target) onStopHighlight?.()
        }}
        onOpenChange={open => { if (!open && target) onStopHighlight?.() }}
        options={[{value:"",label:"Unassigned"}, ...rankedTeachers(eligibleStaff, stats, sub.id, schoolClass)]} optionHints minimumWidth={280} searchPlaceholder="Search teachers"
        placeholder={sub.teacher?.name || "Assign teacher"} showDescriptionInTrigger={false}
        anchorSelector="[data-subject-card]" autoOpen={target}
        className={cn("h-auto min-h-9 rounded-md bg-transparent px-2 py-1 text-[13px] hover:bg-muted focus-visible:bg-muted [&_.truncate]:overflow-visible [&_.truncate]:whitespace-normal [@media(hover:hover)]:[&_svg]:opacity-0 hover:[&_svg]:opacity-100 focus-visible:[&_svg]:opacity-100",
          missing(sec,sub) && "bg-amber-500/10 text-amber-900 dark:text-amber-200 [&_span]:text-current",
          savedCell === sec.id+"/"+sub.id && "bg-emerald-500/15 ring-1 ring-emerald-600",
          target && "ring-2 ring-primary")}
        popoverClassName="max-h-64 shadow-lg [&_.truncate]:whitespace-normal [&_.truncate]:text-[13px]"/>
  }

  const header = (selectionButton = null) => (
      <header className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 items-center gap-1">
            <h2 className="mr-1 text-[18px] font-semibold">{schoolClass.name}</h2>
            <span className="text-[13px] text-muted-foreground">{currentWing?.name || "No wing"}</span>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {sections.length > 0 ? selectionButton : <Button onPress={()=>onAddSection(schoolClass)}><Plus/>Add section</Button>}
        </div>
      </header>
  )
  return (
    <article className="min-w-0 space-y-1.5 [overflow-wrap:anywhere]">
      {!sections.length && header()}
      {!sections.length && <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
        No sections yet. Add a section to add subjects and assign teachers.
      </p>}
      {sections.length > 0 ?
        <Matrix header={header} teachers={teachers} key={String(workspace?.revision)+":"+pendingOnly} workspace={workspace} grade={schoolClass} teacherPicker={teacherPicker}
          onManage={onManageSubjectsForSection} stats={stats} onClassTeacher={onAssignClassTeacher} issues={issues} pendingOnly={pendingOnly}
          unavailable={teachersUnavailable}/> :
        null}
    </article>
  )
}

export function ClassSectionWorkspace({
  classes = [],
  wings = [],
  teachers = [],
  teachersUnavailable = false,
  workspace = undefined,
  stats = new Map(),
  onAddClass,
  onAddSection,
  onManageSubjectsForSection,
  onAssignClassTeacher,
  onAssignSubjectTeacher,
  targetSectionId = null,
  targetSubjectId = null,
  onClearTarget = null,
}) {
  const targetKey = JSON.stringify([targetSectionId, targetSubjectId])
  const [dismissedTarget, setDismissedTarget] = useState(null)
  const isHighlighted = dismissedTarget !== targetKey

  const handleStopHighlight = () => {
    setDismissedTarget(targetKey)
    onClearTarget?.()
  }

  if (classes.length === 0) {
    return (
      <div className="p-8 rounded-2xl border border-border bg-card text-center space-y-3 shadow-xs">
        <BookOpen className="size-10 text-muted-foreground mx-auto" />
        <p className="text-[14px] text-muted-foreground">No classes yet. Add your first class to get started.</p>
        <Button onClick={onAddClass} size="sm" className="cursor-pointer">
          <Plus className="size-3.5 mr-1" /> Add Class
        </Button>
      </div>
    )
  }

  return (
    <div className="min-w-0 space-y-4">
      {classes.map((cls) => (
        <SingleClassCard
          key={cls.id}
          schoolClass={cls} workspace={workspace} stats={stats}
          wings={wings}
          teachers={teachers}
          teachersUnavailable={teachersUnavailable}
          onAddSection={onAddSection}
          onManageSubjectsForSection={onManageSubjectsForSection}
          onAssignClassTeacher={onAssignClassTeacher}
          onAssignSubjectTeacher={onAssignSubjectTeacher}
          targetSectionId={isHighlighted ? targetSectionId : null}
          targetSubjectId={isHighlighted ? targetSubjectId : null}
          onStopHighlight={handleStopHighlight}
        />
      ))}
    </div>
  )
}
