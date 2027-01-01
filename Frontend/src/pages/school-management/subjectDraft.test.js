import { expect, it } from "vitest"
import { copyList, makeDraft, move, placeSubject, review, unify, validate } from "./subjectDraft"

const math={id:"m",name:"Math",teacher:{name:"Asha Kumar"}}
const coding={id:"c",name:"Coding"}
const grade={same_for_all_sections:false,sections:[
  {id:"a",name:"A",subjects:[math],room_overrides:{m:"Lab"}},
  {id:"b",name:"B",subjects:[coding],parallel_subject_ids:["c"]},
]}
const initial=()=>makeDraft(grade,[math,coding])

it("reviews school-wide category changes without moving assignments or rooms",()=>{
  const draft=initial()
  placeSubject(draft,"m",false)
  expect(draft.subjects.m.academic).toBe(false)
  expect(draft.sections).toEqual(initial().sections)
  const result=review(grade,initial(),draft)
  expect(result.impact.join(" ")).toContain("Move Math to Non-academic")
  expect(result.payload.subjects.m.academic).toBe(false)
})

it("keeps split subjects in their category and still allows reordering",()=>{
  const draft=initial()
  draft.subjects.m.parts=[{id:"a",name:"Algebra"},{id:"g",name:"Geometry"}]
  placeSubject(draft,"m",false)
  expect(draft.subjects.m.academic).toBe(true)
  placeSubject(draft,"m",true,"c")
  expect(draft.order).toEqual(["c","m"])
})

it("copies only subjects and reports affected teachers before replacing",()=>{
  const base=initial(),draft=initial()
  copyList(draft,"b","a",false)
  expect(draft.sections.a.ids).toEqual(["m","c"])
  expect(draft.sections.a.parallel).toEqual([])
  expect(review(grade,base,draft).impact).toEqual([])
  copyList(draft,"b","a",true)
  expect(review(grade,base,draft).impact.join(" ")).toContain("Asha Kumar")
  expect(review(grade,base,draft).payload.sections.a.rooms).toEqual({})
})

it("merges lists and parallel flags without spreading overrides",()=>{
  const draft=initial()
  unify(draft,"")
  expect(draft.sections.a.parallel).toEqual(["c"])
  expect(draft.sections.b.rooms).toEqual({})
  expect(draft.sections.b.ids).toEqual(["m","c"])
})

it("rejects duplicate names, incomplete splits and preserves the original order for conflict checks",()=>{
  const draft=initial()
  draft.subjects.c.name=" math "
  expect(validate(draft)).toContain("already exists")
  draft.subjects.c.name="Coding"
  draft.subjects.c.parts=[{id:"p",name:"A"}]
  expect(validate(draft)).toContain("distinct")
  draft.subjects.c.parts=[]
  move(draft,"c","m")
  expect(review(grade,initial(),draft).payload).toMatchObject({order:["c","m"],original_order:["m","c"]})
})


it("restores and clears lecture counts without retaining removed subjects",()=>{
  const saved={sections:[{id:"a",name:"A",subjects:[math],lecture_counts:{m:{weekly:7,max_daily:2}}}]}
  const base=makeDraft(saved,[])
  const draft=makeDraft(saved,[])
  expect(review(saved,base,draft).count).toBe(0)
  expect(draft.sections.a.counts.m.weekly).toBe("7")
  draft.sections.a.counts.m={weekly:"",max_daily:""}
  expect(review(saved,base,draft).payload.sections.a.lecture_counts).toEqual({})
  draft.sections.a.ids=[]
  expect(review(saved,base,draft).payload.sections.a.lecture_counts).toEqual({})
})
