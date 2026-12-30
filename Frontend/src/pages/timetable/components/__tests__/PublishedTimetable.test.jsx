// @vitest-environment jsdom
import {afterEach,expect,it,vi} from "vitest"
import {cleanup,fireEvent,render,screen} from "@testing-library/react"
import {useQuery} from "@tanstack/react-query"
import {PublishedTimetable} from "../PublishedTimetable"

vi.mock("@tanstack/react-query",()=>({useQuery:vi.fn()}))
vi.mock("../ClassWiseGridView",()=>({ClassWiseGridView:()=>null}))
vi.mock("../TeacherWiseGridView",()=>({TeacherWiseGridView:()=>null}))
vi.mock("../PrintTimetableModal",()=>({PrintTimetableModal:()=> <p>Print options</p>}))
vi.mock("../ExportTimetableModal",()=>({ExportTimetableModal:()=> <p>Export options</p>}))

afterEach(cleanup)

function show(manage=false,failed=false,view="live-dashboard",exportAllowed=false) {
  const setParams=vi.fn()
  const refetch=vi.fn()
  vi.mocked(useQuery).mockReturnValue(/** @type {any} */({refetch,isError:failed,data:{
    published:true,version:130,active:true,slots:[],setups:[],wings:[{id:"w",name:"Primary",sections:[]}],lessons:[],teachers:[],
    grid:{wings:[{id:"w",classes:[]}],eligible_teachers:[]}
  }}))
  render(<PublishedTimetable params={new URLSearchParams("perspective="+view)} setParams={setParams}
    user={{id:"user",school_id:"school",permissions:exportAllowed?["EXPORT_TIMETABLE"]:manage?["MANAGE_TIMETABLE"]:[]}}/>)
  return {refetch,setParams}
}

it.each(["class-wise","teacher-wise"])("puts filters and authorised output actions in the %s heading",view=>{
  show(false,false,view,true)
  const header=screen.getByRole("heading",{name:"Timetable"}).closest("header")
  expect(header.contains(screen.getByRole("group",{name:"Timetable tools"}))).toBe(true)
  fireEvent.click(screen.getByRole("button",{name:"Wing · All wings"}))
  fireEvent.click(screen.getByText("Primary"))
  expect(screen.getByRole("button",{name:"Wing · Primary"})).toBeTruthy()
  expect(screen.getByLabelText("Search timetable")).toBeTruthy()
  for(const action of ["Export","Print"]){
    fireEvent.click(screen.getByRole("button",{name:action}))
    expect(screen.getByText(action+" options")).toBeTruthy()
  }
})

it("keeps the published filters available without export permission",()=>{
  show(false,false,"teacher-wise")
  expect(screen.getByLabelText("Search timetable")).toBeTruthy()
  expect(screen.queryByRole("button",{name:/Export|Print/})).toBeNull()
})

it.each([["live-dashboard","Live"],["class-wise","Class-wise"],["teacher-wise","Teacher-wise"],["today","My Schedule"]])(
  "keeps the heading and selector together for %s",(id,label)=>{
    show(false,false,id)
    const heading=screen.getByRole("heading",{name:"Timetable"})
    const selector=screen.getByRole("button",{name:"Timetable views · "+label})
    expect(heading.parentElement).toBe(selector.parentElement)
  }
)

it("offers published views without draft controls or a permanent refresh button",()=>{
  const {setParams}=show()
  expect(screen.queryByText(/Version|Preview/)).toBeNull()
  expect(screen.queryByRole("button",{name:/Refresh|Retry|Timetable options/})).toBeNull()
  fireEvent.click(screen.getByRole("button",{name:/Timetable views/}))
  expect(screen.queryByText("Timetable Management")).toBeNull()
  fireEvent.click(screen.getByText("My Schedule"))
  expect(setParams).toHaveBeenCalledWith({perspective:"today"})
})

it("lets managers open the draft editor and retry a failed update",()=>{
  const {refetch,setParams}=show(true,true)
  fireEvent.click(screen.getByRole("button",{name:"Retry"}))
  expect(refetch).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole("button",{name:/Timetable views/}))
  fireEvent.click(screen.getByText("Timetable Management"))
  expect(setParams).toHaveBeenCalledWith({mode:"draft",perspective:"class-wise"})
})
