import { FileSpreadsheet, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"

const actionStyle = "h-[32px] gap-1.5 rounded-xl border-border/80 bg-background px-2.5 text-[13px] font-semibold shadow-2xs hover:bg-muted/60"

export function TimetableOutputActions({ onOpenExport, onOpenPrint }) {
  return <>
    {onOpenExport && (
      <Button variant="outline" className={actionStyle} onPress={onOpenExport}
        aria-label="Export" title="Export timetable to Excel (.xlsx)">
        <FileSpreadsheet className="size-4 text-emerald-600 dark:text-emerald-400" />
        <span className="hidden sm:inline">Export</span>
      </Button>
    )}
    {onOpenPrint && (
      <Button variant="outline" className={actionStyle} onPress={onOpenPrint}
        aria-label="Print" title="Print timetable">
        <Printer className="size-4 text-primary" />
        <span className="hidden sm:inline">Print</span>
      </Button>
    )}
  </>
}
