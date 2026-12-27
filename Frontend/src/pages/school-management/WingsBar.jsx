import { Layers } from "lucide-react"
import { Button } from "@/components/ui/button"

export function WingsBar({ wings, classes, selectedWingId, onSelectWing }) {
  const assigned = new Set(wings.flatMap(w => w.class_ids || []))
  const unassigned = classes.filter(c => !assigned.has(c.id))
  const filters = [
    { id: "all", name: "All wings", count: classes.length },
    ...wings.map(w => ({ ...w, count: w.class_ids?.length || 0 })),
  ]
  if (unassigned.length) filters.push({ id: "unassigned", name: "No wing", count: unassigned.length })

  return <div className="flex min-w-0 flex-auto flex-wrap items-center gap-1">
    <div role="group" aria-label="Filter classes by wing" className="flex min-w-0 flex-wrap items-center gap-1">
      {filters.map(w => <Button key={w.id} variant="ghost" aria-pressed={selectedWingId === w.id}
        className="h-auto min-h-9 max-w-full rounded-lg px-2 text-[14px] whitespace-normal aria-pressed:bg-primary/10 aria-pressed:text-primary"
        onPress={() => onSelectWing(w.id)}>
        {w.id === "all" && <Layers/>}
        <span className="min-w-0 [overflow-wrap:anywhere]">{w.name}</span>
        <span className="text-[12px] tabular-nums text-muted-foreground">{w.count}</span>
      </Button>)}
    </div>
  </div>
}
