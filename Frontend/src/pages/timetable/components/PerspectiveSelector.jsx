import { PageHeader } from "@/components/common/PageHeader"
import { CalendarDays, Check, ChevronDown, GraduationCap, Radio, Settings, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenuTrigger, DropdownMenu, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"

const views = [
  { id: "live-dashboard", label: "Live", icon: Radio },
  { id: "class-wise", label: "Class-wise", icon: GraduationCap },
  { id: "teacher-wise", label: "Teacher-wise", icon: UserRound },
  { id: "today", label: "My Schedule", icon: CalendarDays },
]
const management = { id: "management", label: "Timetable Management", icon: Settings }

export function TimetableTitle({ mode, canManage, onChange, children = null }) {
  const current = mode === management.id && canManage
    ? management : views.find(view => view.id === mode) ?? views[1]
  const item = ({ id, label, icon: Icon }) => (
    <DropdownMenuItem key={id} textValue={label} onAction={() => {
      if (id === current.id) return
      onChange(id === management.id ? { mode: "draft", perspective: "class-wise" } : { perspective: id })
    }}>
      <Icon aria-hidden="true" />
      <span className="flex-1">{label}</span>
      {current.id === id && <Check aria-label="Selected" />}
    </DropdownMenuItem>
  )

  return <PageHeader title="Timetable" context={
      <DropdownMenuTrigger>
        <Button variant="ghost" aria-label={"Timetable views · " + current.label} className="timetableView">
          <current.icon aria-hidden="true" />
          {current === management ? "Management" : current.label}
          <ChevronDown aria-hidden="true" />
        </Button>
        <DropdownMenu aria-label="Timetable views" className="w-max min-w-52">
          {views.map(item)}
          {canManage && <DropdownMenuSeparator />}
          {canManage && item(management)}
        </DropdownMenu>
      </DropdownMenuTrigger>
  }>
    {children}
  </PageHeader>
}
