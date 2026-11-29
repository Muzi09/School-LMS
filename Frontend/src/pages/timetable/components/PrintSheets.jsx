import { forwardRef, useLayoutEffect, useRef, useState } from "react"

import { sheetStarts } from "../sheetStarts"

const PX_PER_MM = 96 / 25.4
const GAP_MM = 2

export const PrintSheets = forwardRef(function PrintSheets(/** @type {{cards: React.ReactNode[], orientation: string, margin: number, sideMargin: number, arrangement: string, onPageCount?: (count: number) => void}} */ { cards, orientation, margin, sideMargin, arrangement, onPageCount }, ref) {
  const root = useRef(null)
  const [starts, setStarts] = useState([0])
  const width = orientation === "portrait" ? 210 : 297
  const height = orientation === "portrait" ? 297 : 210
  const columns = arrangement === "two" ? 2 : 1
  useLayoutEffect(() => {
    const slips = Array.from(root.current.querySelectorAll(".tt-slip"))
    function measure() {
      const heights = slips.map(slip => slip.getBoundingClientRect().height)
      // Reserve a fraction of a millimetre for print rounding at page boundaries.
      const available = (height - 2 * margin - 0.25) * PX_PER_MM
      const next = sheetStarts(heights, columns, available, GAP_MM * PX_PER_MM, arrangement === "single")
      setStarts(previous => previous.length === next.length && previous.every((v,i) => v === next[i]) ? previous : next)
      onPageCount?.(next.reduce((count, start, i) => {
        const end = next[i + 1] ?? heights.length
        return count + Math.max(1, Math.ceil(Math.max(...heights.slice(start, end)) / available))
      }, 0))
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(measure)
    slips.forEach(slip => observer.observe(slip))
    return () => observer.disconnect()
  }, [cards, starts, height, margin, sideMargin, columns, arrangement, onPageCount])

  const boundaries = cards.length ? [...new Set([0,...starts.filter(i => i < cards.length)])] : []
  return <div ref={ref} className="tt-print" style={/** @type {React.CSSProperties & Record<`--tt-${string}`, string | number>} */ ({
    "--tt-width": width + "mm", "--tt-height": height + "mm", "--tt-margin": margin + "mm", "--tt-side-margin": sideMargin + "mm",
    "--tt-columns": columns, "--tt-gap": GAP_MM + "mm",
  })}>
    <div ref={root}>
      {boundaries.map((start, i) => <section className="tt-sheet" key={start}>
        <div className="tt-grid">{cards.slice(start, boundaries[i + 1] ?? cards.length)}</div>
      </section>)}
      {!cards.length && <p>No classes or teachers selected to print.</p>}
    </div>
  </div>
})
