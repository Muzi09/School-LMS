import schoolLogo from "@/assets/ideal-school-logo.png"
import { DEFAULT_SCHOOL_NAME } from "@/lib/schoolBranding"
import { cn } from "@/lib/utils"

/**
 * Circular school emblem with minimal inner margin, optional brand halo, and fallback logo.
 */
export function SchoolLogo({
  src = null,
  alt = `${DEFAULT_SCHOOL_NAME} Logo`,
  variant = "compact",
  className = undefined,
  imgClassName = undefined,
}) {
  const isFeatured = variant === "featured"

  const innerCircle = (
    <div
      className={cn(
        "flex size-full items-center justify-center rounded-full bg-white overflow-hidden",
        isFeatured ? "p-[2px]" : "p-px ring-1 ring-[#312e73]/20 dark:ring-primary/35 shadow-xs",
        !isFeatured && className
      )}
    >
      <img
        src={src || schoolLogo}
        alt={alt}
        className={cn("size-full object-contain rounded-full", imgClassName)}
        onError={(e) => {
          if (!e.currentTarget.dataset.fallbackApplied) {
            e.currentTarget.dataset.fallbackApplied = "true"
            e.currentTarget.src = schoolLogo
          }
        }}
      />
    </div>
  )

  if (!isFeatured) {
    return innerCircle
  }

  return (
    <div className={cn("relative shrink-0 rounded-full", className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-full bg-gradient-to-tr from-[#312e73]/40 via-[#bad701]/35 to-[#ea520f]/40 blur-lg opacity-80"
      />
      <div className="relative size-full rounded-full bg-gradient-to-tr from-[#312e73] via-[#bad701] to-[#ea520f] p-[2.5px] shadow-xl shadow-[#312e73]/25">
        {innerCircle}
      </div>
    </div>
  )
}
