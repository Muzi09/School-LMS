import { describe,expect,it } from "vitest"
import { conflicts, duties, linkLessons, periodCounts, recordChange, suggestions } from "./teacherOps"
import { changesFor, pasteCells, stillValid } from "./assignmentTools"

const teachers=[{id:"a",name:"Alice"},{id:"b",name:"Beth"}]
const math={id:"m",name:"Math",teacher:teachers[1]}
const science={id:"s",name:"Science",teacher:teachers[0]}
const sections=[
  {id:"1",name:"A",subjects:[math,science],class_teacher:teachers[0],room_overrides:{m:"Lab"}},
  {id:"2",name:"B",subjects:[{...math,teacher:teachers[0]}]}
]
const grade={id:"g",name:"Class",same_for_all_sections:false,sections}
const config={classes:[grade],wings:[]}
const changes=changesFor(duties([grade],true).filter(c=>c.section.id==="1" && c.subject.id!=="m").map(c=>({...c,next:"b"})),teachers,[])

describe("Matrix tools",()=>{
  it("checks class teacher duties and preserves unsaved parts of a batch",()=>{
    expect(changes).toHaveLength(2)
    expect(stillValid(changes,config,teachers)).toBe(true)
    const history=recordChange({undo:[],redo:[]},changes)
    expect(stillValid(history.undo[0],config,teachers)).toBe(false)
    const partial=recordChange(history,[history.undo[0][0]],"undo")
    expect(partial.undo[0]).toHaveLength(1)
    expect(partial.redo[0][0].teacherId).toBe("b")
    expect(recordChange(partial,changes).redo).toHaveLength(0)
  })
  it("links published names only when unambiguous within a section",()=>{
    const slots=[{section_id:"1",lessons:[{subject:" Math "}]}]
    expect(linkLessons(slots,[grade])[0].lessons[0].subject_id).toBe("m")
    const duplicate={...grade,sections:[{id:"1",subjects:[math,{...math,id:"other"}]}]}
    expect(linkLessons(slots,[duplicate])[0].lessons[0].subject_id).toBeNull()
  })
  it("flags an overlap but accounts for simultaneous removal and adjacent lessons",()=>{
    const slot={section_id:"1",day:"Mon",start:"08:00",end:"09:00",lessons:[{teacher_id:"a",subject_id:"s"}]}
    const other={...slot,section_id:"2",lessons:[{teacher_id:"b",subject_id:"m"}]}
    expect(conflicts([slot,other],changes)).toHaveLength(1)
    expect(conflicts([slot,other],[...changes,{sectionId:"2",subjectId:"m",teacherId:null}])).toEqual([])
    expect(conflicts([slot,{...other,start:"09:00"}],changes)).toEqual([])
    expect(periodCounts([{...slot,lessons:[...slot.lessons,...slot.lessons]}]).get("a")).toBe(1)
  })
  it("prioritizes teachers already teaching the selected subject",()=>{
    const single={...grade,sections:[sections[0]]}
    expect(suggestions(teachers,[duties([single])[0]],[])[0].id).toBe("b")
  })
  it("previews teacher-only paste and warns when the subject differs",()=>{
    const cells=duties([grade])
    const paste=pasteCells(cells,[cells[1],cells[2]],[{id:"b",subject:"m"}])
    const review=changesFor(paste,teachers,[])
    expect(review.map(c=>[c.subjectId,c.teacherId,c.mismatch])).toEqual([["s","b",true],["m","b",false]])
    expect(sections[1].subjects[0].teacher).toBe(teachers[0])
  })
})
