import { describe, expect, it } from "vitest"
import { matrixRows } from "./schoolWorkspace"
import { changesFor, makeCells, matrixWidths, pasteCells, rectangle, stillValid, teacherRecords, weeklyLoad } from "./assignmentTools"

const teachers=[{id:"a",name:"Teacher A",assigned_wing_ids:["w"]},{id:"b",name:"Teacher B",assigned_wing_ids:["v"]}]
const math={id:"m",name:"Mathematics",teacher:teachers[0]}
const sections=[
  {id:"1",name:"A",class_teacher:teachers[1],subjects:[math,{id:"l",is_split:true,child_subjects:[{id:"f",name:"French",teacher:teachers[0]}]}]},
  {id:"2",name:"B",subjects:[{...math,teacher:null}]},
  {id:"3",name:"C",subjects:[math]},
]
const grade={id:"11",wing_id:"w",name:"11",sections}
const rows=matrixRows(grade)
const cells=makeCells(grade,rows,sections)
const config={classes:[grade],wings:[{id:"w"}]}

describe("teacher allocation matrix",()=>{
  it("selects ranges in either direction and skips subjects a section does not offer",()=>{
    expect(rectangle(cells,cells[2],cells[3]).map(c=>c.key)).toEqual(["1/m","2/m","3/m","1/f"])
    expect(rectangle(cells,cells[3],cells[2])).toEqual(cells)
  })
  it("rejects paste into gaps and copies a single teacher across a selection",()=>{
    expect(()=>pasteCells(cells,[cells[1]],[{id:"a",dx:0,dy:0},{id:"b",dx:0,dy:1}])).toThrow()
    expect(()=>pasteCells(cells,[cells[0],cells[2]],[{id:"a",dx:0,dy:0},{id:"b",dx:1,dy:0}])).toThrow()
    expect(pasteCells(cells,cells,[{id:"a"}]).map(c=>c.next)).toEqual(["a","a","a","a"])
  })
  it("reviews only changes and prevents stale or out-of-wing writes",()=>{
    const changes=changesFor(pasteCells(cells,cells,[{id:"a"}]),teachers,config.wings)
    expect(changes.map(c=>c.key)).toEqual(["2/m"])
    expect(stillValid(changes,config,teachers)).toBe(true)
    expect(stillValid(changes,config,[])).toBe(false)
    expect(stillValid([{...changes[0],previous:"b"}],config,teachers)).toBe(false)
    expect(changesFor([{...cells[1],next:"b"}],teachers,config.wings)[0].blocked).toBe(true)
    expect(changesFor([{...cells[0],next:null}],teachers,config.wings)[0].after).toBe("Unassigned")
  })
  it("counts split duties and distinct sections separately from class teachers",()=>{
    const [a,b]=teacherRecords([grade],teachers)
    expect(a.duties).toHaveLength(3)
    expect(a.sections.size).toBe(2)
    expect(b.homerooms).toHaveLength(1)
  })
  it("counts a combined period once and excludes adjacent periods from overlaps",()=>{
    const slot={day:"Mon",section_id:"1",start:"09:00",end:"10:00",lessons:[{teacher_id:"a"},{teacher_id:"a"}]}
    const load=weeklyLoad([slot,{...slot,section_id:"2"},{...slot,section_id:"3",start:"10:00",end:"11:00"}],"a")
    expect(load.lessons).toHaveLength(3)
    expect(load.overlaps).toHaveLength(1)
  })
  it("allocates more room to longer names within a bounded width",()=>{
    const widths=matrixWidths(sections,rows,name=>name.length*12)
    expect(widths[1]).toBeGreaterThan(widths[0])
    expect(matrixWidths(sections,rows,()=>900)[0]).toBe(285)
  })
})
