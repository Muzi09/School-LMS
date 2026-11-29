export function moveItem(items, index, direction) {
  const reordered = [...items]
  const target = index + direction
  if (target < 0 || target >= items.length) return reordered
  const [item] = reordered.splice(index, 1)
  reordered.splice(target, 0, item)
  return reordered
}
