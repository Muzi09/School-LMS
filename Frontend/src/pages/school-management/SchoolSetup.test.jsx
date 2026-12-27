// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { SchoolSetup } from "./SchoolSetup"

afterEach(cleanup)
const grade={id:"6",name:"Class 6",sections:[{id:"a",name:"A"}]}
const senior={id:"11",name:"Class 11",sections:[{id:"b",name:"B"}]}
const props={classes:[grade,senior],wings:[],active:senior,close:vi.fn(),sectionActions:{add:vi.fn()},
  classActions:{},wingActions:{},suspended:false}

it("preserves the selected class when a section editor replaces setup",()=>{
  const {rerender}=render(<SchoolSetup {...props}/>)
  fireEvent.click(screen.getByRole("button",{name:"Sections"}))
  const selector=screen.getByRole("combobox",{name:"Class"})
  expect(selector.value).toBe("11")
  fireEvent.change(selector,{target:{value:"6"}})
  fireEvent.click(screen.getByRole("button",{name:"Add section"}))
  expect(props.sectionActions.add).toHaveBeenCalledWith(grade)
  rerender(<SchoolSetup {...props} suspended/>)
  expect(screen.queryByRole("dialog")).toBeNull()
  rerender(<SchoolSetup {...props}/>)
  expect(screen.getByRole("combobox",{name:"Class"}).value).toBe("6")
})

it("starts with class creation for an empty school",()=>{
  render(<SchoolSetup {...props} classes={[]}/>)
  expect(screen.getByRole("button",{name:"Add class"})).toBeTruthy()
})

it("identifies the current class and its wing in setup",()=>{
  const wings=[{id:"p",name:"Primary",class_ids:["6"]},{id:"s",name:"Senior",class_ids:["11"]}]
  const {container}=render(<SchoolSetup {...props} wings={wings}/>)
  expect(container.ownerDocument.querySelector('[aria-current="true"]').textContent).toContain("Senior")
  fireEvent.click(screen.getByRole("button",{name:"Classes"}))
  expect(container.ownerDocument.querySelector('[aria-current="true"]').textContent).toContain("Class 11")
})
