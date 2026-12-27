import { expect, it, vi } from "vitest"
import { teacherRecords } from "./assignmentTools"
import { classTeacherOptions, matrixRows, rankedTeachers, schoolChecks, teacherStats } from "./schoolWorkspace"
import { applyChanges, buildChanges } from "./bulkChanges"

const wings = [{id:"w"}]
const teachers = ["Anna","Anita","Leela"].map((name,i) => ({name,id:String(i),assigned_wing_ids:i===2?[]:["w"]}))
const math = {id:"math",name:"Math",teacher:teachers[0]}
const split = {id:"l",name:"Languages",is_split:true,child_subjects:[{id:"h",name:"Hindi",teacher:teachers[1]}]}
const grade = { id:"6",name:"Class 6",wing_id:"w",same_for_all_sections:false,sections:[
  {id:"a",name:"A",subjects:[math,split],class_teacher:teachers[1]},
  {id:"b",name:"B",subjects:[{...math,teacher:null}]},
  {id:"c",name:"C",subjects:[{...math,teacher:teachers[2]}]},
]}
const args = {grade,classes:[grade],wings,teachers,subjectId:"math",sourceId:"a",toId:"1",fromId:"0"}

it("keeps split children and distinguishes absent subjects from unassigned teachers",()=>{
  const rows = matrixRows(grade)
  expect(rows.map(r=>r.id)).toEqual(["math","h"])
  expect(rows[1].cells.has("b")).toBe(false)
  expect(rows[0].cells.get("b").teacher).toBeNull()
  expect(schoolChecks([grade],teachers,wings).get("6").map(i=>i.kind)).toEqual(
    ["Class teachers","Subject teachers","Class teachers","Subject teachers"])
})

it("prioritises subject experience and counts unique assigned sections",()=>{
  const stats = teacherStats([grade])
  expect(rankedTeachers(teachers,stats,"h")[0]).toMatchObject({label:"Anita",count:1})
})
it("copies only overlapping assignments and never removes existing subjects",()=>{
  expect(buildChanges({...args,mode:"copy"}).map(c=>c.key)).toEqual(["b/math","c/math"])
  expect(buildChanges({...args,mode:"subjects"}).map(c=>c.subjectIds)).toEqual([["math","l"],["math","l"]])
  expect(buildChanges({...args,mode:"subjects",grade:{...grade,same_for_all_sections:true}})).toHaveLength(0)
})
it("previews replacements by teacher ID and blocks ineligible destinations",()=>{
  const changes=buildChanges({...args,mode:"replace",toId:"2"})
  expect(changes).toHaveLength(1)
  expect(changes[0]).toMatchObject({key:"a/math",blocked:true})
})
it("reports saved assignments, conflict warnings and partial failures separately", async()=>{
  const changes=buildChanges({...args,mode:"assign"})
  const service={assignSectionSubjectTeacher:vi.fn().mockResolvedValueOnce({warning:{has_conflict:true,details:"Conflict"}})
    .mockRejectedValueOnce(new Error("Retry")).mockResolvedValueOnce({})}
  const report=await applyChanges(service,changes,vi.fn())
  expect(report.saved).toBe(2)
  expect(report.failures[0].key).toBe("b/math")
  expect(report.warnings).toHaveLength(1)
})

it("shows the Teachers tab assignment count separately from class teacher duties",()=>{
  const classes=[{...grade,sections:[
    {...grade.sections[0],subjects:[{...math,teacher:teachers[1]},split]},
    {...grade.sections[1],class_teacher_id:"1"}
  ]}]
  const stats=teacherStats(classes)
  const ranked=rankedTeachers(teachers,stats,"h")
  for(const {person,duties} of teacherRecords(classes,teachers)) {
    expect(ranked.find(t=>t.value===person.id).hint).toBe(String(duties.length))
  }
  expect(ranked[0].hint).toBe("2")
  const options=classTeacherOptions(teachers,stats)
  expect(options.find(t=>t.value==="1").hint).toBe("CT · 6A, 6B")
  expect(options.find(t=>t.value==="0").hint).toBe("")
})
