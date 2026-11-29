import { ArrowDown, ArrowUp } from "lucide-react"
import { Button } from "@/components/ui/button"

export function OrderButtons({ name, index, count, disabled = false, onMove }) {
  return (
    <span className="inline-flex shrink-0 gap-1">
      <Button type="button" variant="ghost" size="icon-sm"
        aria-label={`Move ${name} up`} isDisabled={disabled || index === 0}
        onPress={() => onMove(-1)}>
        <ArrowUp />
      </Button>
      <Button type="button" variant="ghost" size="icon-sm"
        aria-label={`Move ${name} down`} isDisabled={disabled || index === count - 1}
        onPress={() => onMove(1)}>
        <ArrowDown />
      </Button>
    </span>
  )
}
