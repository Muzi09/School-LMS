import { expect, it } from "vitest"
import { splitGrades, wingLayout, wingStacks } from "../wingLayout"

const rows = [4,3,3,3,3].flatMap((size, i) =>
  Array.from({length:size}, (_, id) => ({class_name:String(6+i), id})))
const wings = [{rows}, {rows:rows.slice(0,4)}]

it("allocates extra space to a long wing only where it fits", () => {
  expect(wingLayout(wings, 1200)).toEqual({tracks:3,spans:[2,1]})
  expect(wingLayout(wings, 768)).toEqual({tracks:2,spans:[1,1]})
  expect(wingLayout(wings, 310)).toEqual({tracks:1,spans:[1,1]})
})
it("keeps grades together and preserves section order across lanes", () => {
  const lanes = splitGrades(rows, 2)
  expect(lanes.map(l => l.length)).toEqual([7,9])
  expect(lanes.flat()).toEqual(rows)
  expect(splitGrades(rows, 3).flat()).toEqual(rows)
})

it("stacks neighbouring short wings in saved order and keeps the large wing separate",()=>{
  const columns=[3,4,17,8].map(n=>({rows:rows.slice(0,n),rosterLines:2,collapsed:false}))
  const stacks=wingStacks(columns,780)
  expect(stacks.map(s=>s.stack.length)).toEqual([2,1,1])
  expect(stacks.flatMap(s=>s.stack)).toEqual(columns)
  expect(wingStacks(columns,320)).toHaveLength(1)
  expect(wingStacks(columns,1600)).toHaveLength(4)
})
