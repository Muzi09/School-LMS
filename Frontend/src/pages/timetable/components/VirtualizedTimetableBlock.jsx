import { memo, useEffect, useRef, useState } from "react"

/** @typedef {{ id?: string, estimatedHeight: number, eager?: boolean, keepMounted?: boolean, children: import('react').ReactNode }} BlockProps */

// Keep a section's place in the document while its timetable is off screen.
// The wrapper also remains a scroll target for the class jump rail.
export const VirtualizedTimetableBlock = memo(function VirtualizedTimetableBlock(/** @type {BlockProps} */ {
  id,
  eager = false,
  estimatedHeight,
  keepMounted = false,
  children,
}) {
  const wrapperRef = useRef(null)
  const contentRef = useRef(null)
  const [nearViewport, setNearViewport] = useState(() => eager || typeof IntersectionObserver === "undefined")
  const [focused, setFocused] = useState(false)
  const [height, setHeight] = useState(estimatedHeight)
  const mounted = nearViewport || keepMounted || focused

  useEffect(() => {
    const wrapper = wrapperRef.current
    if (!wrapper || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      ([entry]) => setNearViewport(entry.isIntersecting),
      { rootMargin: "250px 0px" },
    )
    observer.observe(wrapper)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const content = contentRef.current
    if (!mounted || !content) return
    const measure = () => setHeight(content.getBoundingClientRect().height)
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    observer.observe(content)
    return () => observer.disconnect()
  }, [mounted])

  return (
    <div
      ref={wrapperRef}
      id={id}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
      className="scroll-mt-32 sm:scroll-mt-36"
      style={mounted ? undefined : { height }}
    >
      {mounted && <div ref={contentRef}>{children}</div>}
    </div>
  )
})
