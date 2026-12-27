// Keep one lane per wing before giving a busy wing extra horizontal space.
export function wingLayout(columns, width) {
  const spans = columns.map(() => 1)
  const capacity = Math.floor((width + 4) / 313)
  for (let i = columns.length; i < capacity; i++) {
    let best = -1
    let longest = 7
    columns.forEach(({ rows }, index) => {
      if (columns[index].stack?.length > 1 || columns[index].collapsed) return
      const length = rows.length / spans[index]
      if (length > longest) {
        best = index
        longest = length
      }
    })
    if (best < 0) break
    spans[best]++
  }
  const tracks = Math.max(1, Math.min(spans.reduce((a, b) => a + b, 0), Math.floor((width + 4) / 245)))
  return { tracks, spans }
}

// Keep neighbouring wings in the saved order. Estimate height in lesson rows,
// including the heading and a few lines of available staff.
export function wingStacks(columns, width) {
  const stacks=columns.map(c=>({
    stack:[c], rows:c.rows, collapsed:c.collapsed,
    height:c.collapsed ? 1 : c.rows.length+1+c.rosterLines,
  }))
  const capacity=Math.max(1,Math.floor((width+4)/245))
  while (stacks.length>1) {
    let best=-1, cost=Infinity
    for(let i=0;i<stacks.length-1;i++){
      const a=stacks[i], b=stacks[i+1]
      const combined=a.height+b.height
      if(stacks.length<=capacity && !a.collapsed && !b.collapsed) continue
      if(combined<cost){best=i;cost=combined}
    }
    if(best<0) break
    const a=stacks[best], b=stacks[best+1]
    stacks.splice(best,2,{
      stack:[...a.stack,...b.stack], rows:[...a.rows,...b.rows],
      collapsed:a.collapsed && b.collapsed, height:cost,
    })
  }
  return stacks
}

// Weight single-row layouts by the names and subjects shown, with a readable floor.
export function wingTracks(columns, tracks, spans, width) {
  if (tracks !== spans.reduce((a,b)=>a+b,0) || width < tracks*266) return "repeat("+tracks+", minmax(0,1fr))"
  return columns.flatMap(({rows},i)=>splitGrades(rows,spans[i]).map(lane=>{
    const lengths=lane.map(row=>row.name.length+Math.max(0,...row.scheduled.map(l=>
      (l.teacher?.length||0)+(l.subject?.length||0)+String(l.room||"").length)))
    const weight=Math.max(26,Math.min(45,Math.max(...lengths)))+Math.min(lane.length,14)*0.5
    return "minmax(260px,"+weight+"fr)"
  })).join(" ")
}

// Read down, then across. Prefer a grade boundary near each balanced split.
export function splitGrades(rows, count) {
  const lanes = []
  let start = 0
  for (let remaining = count; remaining > 1; remaining--) {
    const target = start + Math.ceil((rows.length - start) / remaining)
    let end = target
    for (const offset of [0, -1, 1, -2, 2]) {
      const at = target + offset
      if (at > start && at <= rows.length - remaining + 1 && rows[at-1].class_name !== rows[at].class_name) {
        end = at
        break
      }
    }
    lanes.push(rows.slice(start, end))
    start = end
  }
  lanes.push(rows.slice(start))
  return lanes
}
