// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ManageSubjects } from "./ManageSubjects"
import { schoolConfigService } from "@/api/schoolConfigService"

afterEach(()=>{
  cleanup()
  vi.restoreAllMocks()
})

const button=name=>screen.getByRole("button",{name})
const option=name=>screen.getByRole("option",{name})
async function open(shared,category){
  const english={id:"e",name:"English",is_academic:true}
  const catalog=[english,{id:"m",name:"Mathematics"},{id:"s",name:"Science"},{id:"a",name:"Art",is_academic:false}]
  const sections=["A","B"].map(name=>({id:name,name,subjects:[english]}))
  const grade={id:"6",name:"Class 6",same_for_all_sections:shared,sections}
  render(<QueryClientProvider client={new QueryClient()}>
    <ManageSubjects classes={[grade]} initialClass={grade} initialSection={sections[0]} catalog={catalog} close={vi.fn()}/>
  </QueryClientProvider>)
  fireEvent.click(button("Add "+category+" subject"))
  const input=await screen.findByRole("combobox",{name:"Search available subjects"})
  await waitFor(()=>expect(document.activeElement).toBe(input))
  return input
}

it("keeps consecutive additions in the section draft and only undoes new picks",async()=>{
  const save=vi.spyOn(schoolConfigService,"saveSubjectDraft").mockResolvedValue({success:true})
  const input=await open(false,"academic")
  expect(screen.queryByRole("option",{name:"English"})).toBeNull()
  expect(screen.queryByRole("option",{name:"Art"})).toBeNull()
  fireEvent.click(option("Science"))
  fireEvent.click(option("Mathematics"))
  fireEvent.click(option("Science Added"))
  fireEvent.change(input,{target:{value:" english "}})
  expect(option("English Added").disabled).toBe(true)
  expect(save).not.toHaveBeenCalled()
  fireEvent.keyDown(input,{key:"Escape"})
  await waitFor(()=>expect(screen.queryByLabelText("Search available subjects")).toBeNull())
  fireEvent.click(button("Save changes"))
  expect(save.mock.calls[0][1].sections.A.ids).toEqual(["e","m"])
  expect(save.mock.calls[0][1].sections.B.ids).toEqual(["e"])
})

it("prevents cross-category duplicates and creates a non-academic subject for all shared sections",async()=>{
  const save=vi.spyOn(schoolConfigService,"saveSubjectDraft").mockResolvedValue({success:true})
  const input=await open(true,"non-academic")
  fireEvent.change(input,{target:{value:"  ENGLISH  "}})
  expect(screen.getByText(/already exists in Academic/)).toBeTruthy()
  expect(screen.queryByRole("option",{name:/Create/})).toBeNull()
  fireEvent.change(input,{target:{value:"  Art   Club  "}})
  fireEvent.keyDown(input,{key:"Enter"})
  expect(input.value).toBe("")
  expect(option("Art Club Added")).toBeTruthy()
  fireEvent.keyDown(input,{key:"Escape"})
  await waitFor(()=>expect(screen.queryByLabelText("Search available subjects")).toBeNull())
  fireEvent.click(button("Save changes"))
  const {subjects,sections}=save.mock.calls[0][1]
  const key=sections.A.ids[1]
  expect(subjects[key]).toMatchObject({name:"Art Club",academic:false})
  expect(sections.B.ids).toContain(key)
})
