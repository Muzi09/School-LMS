// @vitest-environment jsdom
import { afterEach, it, expect, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { schoolConfigService as api } from "@/api/schoolConfigService"
import { restoreChange } from "./schoolUndo"
import { matrixKeys, visibleAssignments } from "./matrixTools"

const math = {id:"m", name:"Math", teacher_id:"current"}
const science = {id:"s", name:"Science"}
const a = {id:"a", name:"A", subjects:[science,math]}
const b = {id:"b", name:"B", subjects:[math]}
const grade = {id:"g", name:"Class 11", same_for_all_sections:false, sections:[a,b]}
afterEach(()=>{cleanup();vi.restoreAllMocks()})

it("orders common subjects first and keeps only relevant rows and sections when pending",()=>{
  const grid=visibleAssignments(grade,[],false)
  expect(grid.mixed).toBe(true)
  expect(grid.rows.map(r=>r.cells.get(a.id).id)).toEqual(["m","s"])
  const filtered=visibleAssignments(grade,[{section:a,sub:science}],true)
  expect(filtered.sections).toEqual([a])
  expect(filtered.rows.map(r=>r.cells.get(a.id).name)).toEqual(["Science"])
})
it("shares row labels when subject sets match despite order or different teachers",()=>{
  const grid=visibleAssignments({...grade,sections:[a,{...b,subjects:[{...math,teacher_id:null},science]}]},[],false)
  expect(grid.mixed).toBe(false)
  expect(grid.rows.map(r=>r.id)).toEqual(["s","m"])
})
it("packs different subjects without gaps and keeps pending cells section-specific",()=>{
  const art={id:"art",name:"Art"}
  const different={...grade,sections:[a,{...b,subjects:[math,art]}]}
  const grid=visibleAssignments(different,[],false)
  expect(grid.rows).toHaveLength(2)
  expect([...grid.rows[1].cells.values()]).toEqual([science,art])
  const filtered=visibleAssignments(different,[{section:a,sub:science},{section:b,sub:math}],true)
  expect([...filtered.rows[0].cells.values()]).toEqual([science,math])
})
it("moves across gaps and keeps the same column vertically",()=>{
  render(<table onKeyDownCapture={matrixKeys}><tbody>
    <tr><td data-edit=""><button>First</button></td><td/><td data-edit=""><button>Third</button></td></tr>
    <tr><td/><td/><td data-edit=""><button>Last</button></td></tr>
  </tbody></table>)
  fireEvent.keyDown(screen.getByText("First"),{key:"ArrowRight"})
  expect(document.activeElement).toBe(screen.getByText("Third"))
  fireEvent.keyDown(document.activeElement,{key:"ArrowDown"})
  expect(document.activeElement).toBe(screen.getByText("Last"))
  fireEvent.keyDown(document.activeElement,{key:"Tab",shiftKey:true})
  expect(document.activeElement).toBe(screen.getByText("Third"))
})
it("does not undo over a later teacher edit",async()=>{
  vi.spyOn(api,"getFullConfig").mockResolvedValue({classes:[grade]})
  const save=vi.spyOn(api,"assignSectionSubjectTeacher").mockResolvedValue({})
  const change={sectionId:"a",subjectId:"m",before:"old",after:"another"}
  await expect(restoreChange(change)).rejects.toThrow(/changed again/)
  expect(save).not.toHaveBeenCalled()
  await restoreChange({...change,after:"current"})
  expect(save).toHaveBeenCalledWith("a","m","old")
})
