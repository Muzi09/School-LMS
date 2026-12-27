import { useLayoutEffect, useRef, useState } from "react"

export function watchWidth(node, update) {
  update()
  if (typeof ResizeObserver === "undefined") return
  let frame
  let width = node.clientWidth
  const observer = new ResizeObserver(() => {
    if (width === node.clientWidth) return
    width = node.clientWidth
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(update)
  })
  observer.observe(node)
  return () => { observer.disconnect(); cancelAnimationFrame(frame) }
}

export function useBoardWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const node = ref.current
    return watchWidth(node, () => setWidth(node.clientWidth))
  }, [])
  return { ref, width }
}
