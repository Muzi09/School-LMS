import { memo, useEffect, useRef, useState } from "react"

/** @typedef {{ sectionId: string, estimatedHeight: number, keepMounted?: boolean, children: import('react').ReactNode }} VirtualizedClassSectionProps */

// Keep a section's place in the document while its timetable is off screen.
// The wrapper also remains a scroll target for the class jump rail.
export const VirtualizedClassSection = memo(function VirtualizedClassSection(/** @type {VirtualizedClassSectionProps} */ {
  sectionId,
  estimatedHeight,
  keepMounted = false,
  children,
}) {
  const wrapperRef = useRef(null)
  const contentRef = useRef(null)
  const [nearViewport, setNearViewport] = useState(() => typeof IntersectionObserver === "undefined")
  const [height, setHeight] = useState(estimatedHeight)
  const mounted = nearViewport || keepMounted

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
      id={`class-section-${sectionId}`}
      className="scroll-mt-32 sm:scroll-mt-36"
      style={mounted ? undefined : { height }}
    >
      {mounted && <div ref={contentRef}>{children}</div>}
    </div>
  )
})
