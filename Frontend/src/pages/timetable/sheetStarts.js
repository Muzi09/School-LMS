// Keep pairs in selection order. The taller slip sets the height of each row.
export function sheetStarts(heights, columns, availableHeight, gap, single) {
  const starts = []
  let used = 0
  for (let i = 0; i < heights.length; i += columns) {
    const rowHeight = Math.max(...heights.slice(i, i + columns))
    if (i === 0 || single || used + gap + rowHeight > availableHeight) {
      starts.push(i)
      used = rowHeight
    } else {
      used += gap + rowHeight
    }
  }
  return starts
}
