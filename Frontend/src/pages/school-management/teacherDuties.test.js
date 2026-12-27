import {describe,it,expect} from "vitest"
import {reviewReason, teacherWorkspace, wingNames, dutyGroups} from "./teacherDuties"
import {changesFor, stillValid} from "./assignmentTools"
import {applyChanges} from "./bulkChanges"

const person={id:"p",name:"Teacher",assigned_wing_ids:["a","b"]}
const wings=[{id:"a",name:"Primary"},{id:"b",name:"Middle"},{id:"c",name:"Senior"}]
const subjects=[{id:"s",name:"Science",teacher:person}]
const classes=[{id:"g",name:"Class 6",wing_id:"b",sections:[
  {id:"10",name:"10",subjects},{id:"2",name:"2",class_teacher:person,subjects},
  {id:"3",name:"3",subjects:[]}
]},{id:"h",name:"Class 11",wing_id:"c",sections:[{id:"11",name:"A",subjects}]}]

describe("Teacher responsibilities",()=>{
  it("shows assigned wings even without duties and keeps existing out-of-wing responsibilities visible",()=>{
    expect(wingNames(person,wings)).toEqual(["Primary","Middle"])
    const {available,current}=teacherWorkspace(classes,person,wings)
    expect(available.get("s").map(c=>c.section.id)).toEqual(["2","10"])
    expect(available.get(null)).toHaveLength(3)
    expect(dutyGroups(current).get("s")).toHaveLength(3)
  })
  it("reviews linked and ambiguous lessons but allows a vacant duty without impact",()=>{
    const change={sectionId:"2",subjectId:"s"}
    const slots=[{section_id:"2",lessons:[{subject_id:"s"}]}]
    expect(reviewReason(change,slots)).toContain("1 linked")
    expect(reviewReason(change,[{section_id:"2",lessons:[{}]}])).toContain("could not be matched")
    expect(reviewReason(change,null)).toContain("verified")
    expect(reviewReason(change,[])).toBe("")
    expect(reviewReason({...change,subjectId:null},null)).toBe("")
  })
  it("routes subject and class teacher removals separately with stale checks",async()=>{
    const {current}=teacherWorkspace(classes,person,wings)
    const changes=changesFor(current.filter(c=>c.section.id==="2").map(c=>({...c,next:null})),[person],wings)
    expect(stillValid(changes,{classes,wings},[person])).toBe(true)
    expect(stillValid(changes.map(c=>({...c,previous:"other"})),{classes,wings},[person])).toBe(false)
    const calls=[]
    const result=await applyChanges({assignClassTeacher:(...args)=>calls.push(args),
      assignSectionSubjectTeacher:(...args)=>calls.push(args)},changes,()=>{})
    expect(result.saved).toBe(2)
    expect(calls).toEqual([["2","s",null],["2",null]])
  })
})
