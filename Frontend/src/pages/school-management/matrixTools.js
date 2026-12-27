import { matrixRows } from "./schoolWorkspace"

export function visibleAssignments(grade, issues, pendingOnly) {
  const sections = pendingOnly ? grade.sections.filter(s => issues.some(i => i.section?.id === s.id)) : grade.sections
  const all = matrixRows(grade)
  const mixed = all.some(row=>row.cells.size!==grade.sections.length)
  const rows = all.filter(row => !pendingOnly || issues.some(i => i.sub?.id === row.id))
  // Stable sorting preserves school display order within each group.
  rows.sort((a,b) => b.cells.size - a.cells.size)
  if (!mixed) return {sections, rows, mixed}

  // Keep common subjects aligned, then pack the remaining assignments within each section.
  const packed = []
  for (const section of sections) {
    let index = 0
    for (const row of rows) {
      const sub = row.cells.get(section.id)
      if (!sub || (pendingOnly && !issues.some(i=>i.section?.id===section.id && i.sub?.id===sub.id))) continue
      packed[index] ??= {id:index,cells:new Map()}
      packed[index++].cells.set(section.id,sub)
    }
  }
  return {sections,rows:packed,mixed}
}

// Keep normal tab order for secondary actions. Within the grid arrows follow
// cell coordinates and skip unavailable assignments.
export function matrixKeys(event) {
  const target = event.target
  const table = event.currentTarget
  if (!table.contains(target) || event.ctrlKey || event.metaKey || event.altKey) return
  const cell = target.closest("td[data-edit]")
  if (!cell || target !== cell.querySelector("button,input") || target.getAttribute("aria-expanded")==="true") return
  const key = event.key
  if (key==="Enter" && target.type==="checkbox") {
    event.preventDefault()
    target.click()
    return
  }
  if (!["ArrowRight","ArrowLeft","ArrowDown","ArrowUp","Tab"].includes(key)) return
  const vertical = key==="ArrowUp" || key==="ArrowDown"
  const choices = Array.from(table.querySelectorAll("td[data-edit]")).filter(item =>
    key==="Tab" || (vertical ? item.cellIndex===cell.cellIndex : item.parentElement===cell.parentElement))
  const step = key==="ArrowUp" || key==="ArrowLeft" || (key==="Tab" && event.shiftKey) ? -1 : 1
  for (let i=choices.indexOf(cell)+step; i>=0 && i<choices.length; i+=step) {
    const control = choices[i].querySelector("button,input")
    if (!control || control.disabled) continue
    event.preventDefault()
    event.stopPropagation()
    control.focus({preventScroll:true})
    choices[i].scrollIntoView?.({block:"nearest",inline:"nearest"})
    return
  }
  if (key!=="Tab") {
    event.stopPropagation()
    event.preventDefault()
  }
}
