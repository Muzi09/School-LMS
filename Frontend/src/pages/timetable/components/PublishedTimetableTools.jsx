import { Check, ChevronDown, Layers, UserRound } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { SearchFilterBar } from "./SearchFilterBar"
import { TimetableOutputActions } from "./TimetableOutputActions"

function TimetableFilter({ label, icon: Icon, options, value, onChange }) {
  const all = { id: "", name: label === "Wing" ? "All wings" : "All teachers" }
  const selected = options.find(option => option.id === value) || all
  return <DropdownMenuTrigger>
    <Button variant="outline" aria-label={label + " · " + selected.name}
      className="h-[32px] max-w-[175px] gap-1.5 rounded-xl border-border/80 bg-background px-2.5 text-[13px] font-semibold shadow-2xs hover:bg-muted/60 max-sm:max-w-[34vw] max-sm:gap-1 max-sm:px-1.5">
      <Icon className="size-4 text-primary" />
      <span className="truncate">{selected.name}</span>
      <ChevronDown className="size-4 text-muted-foreground" />
    </Button>
    <DropdownMenu aria-label={label} className="w-max min-w-44 max-w-[min(280px,90vw)]">
      {[all, ...options].map(option => (
        <DropdownMenuItem key={option.id || "all"} textValue={option.name} onAction={() => onChange(option.id)}>
          <span className="flex-1 whitespace-normal">{option.name}</span>
          {option.id === selected.id && <Check aria-label="Selected" className="text-primary" />}
        </DropdownMenuItem>
      ))}
    </DropdownMenu>
  </DropdownMenuTrigger>
}

export function PublishedTimetableTools({ wings, wing, setWing, teachers, teacherId, setTeacherId,
  filter, setFilter, canExport, setOutput }) {
  return <div role="group" aria-label="Timetable tools"
    className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:gap-1">
    <TimetableFilter label="Wing" icon={Layers} options={wings} value={wing} onChange={setWing} />
    {teachers && <TimetableFilter label="Teacher" icon={UserRound} options={teachers}
      value={teacherId} onChange={setTeacherId} />}
    <SearchFilterBar searchQuery={filter} onSearchChange={setFilter}
      className="min-w-[78px] flex-1 sm:w-[clamp(135px,18vw,280px)] sm:flex-none [&_input]:h-[32px] [&_input]:text-[13px] max-sm:[&_input:placeholder-shown]:pr-1" />
    {canExport && <div className="flex items-center gap-2">
      <TimetableOutputActions onOpenExport={() => setOutput("export")} onOpenPrint={() => setOutput("print")} />
    </div>}
  </div>
}
