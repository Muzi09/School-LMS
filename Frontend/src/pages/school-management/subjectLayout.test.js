import { expect, it } from "vitest"
import { columnNeeds, subjectDialogWidth } from "./subjectLayout"

it.each([
  [true,true,760,820],
  [true,false,860,920],
  [false,true,860,920],
  [false,false,940,1020],
])("sizes the saved section with sharing %s and single room %s", (shared,single,regular,expanded)=>{
  const subjects={
    a:{name:"Languages",academic:true,parts:[]},
    b:{name:"Physical Education",academic:false,parts:[]},
  }
  const base={shared,subjects,sections:{one:{single,ids:["a","b"]},two:{single,ids:[]}}}
  expect(subjectDialogWidth(base,"one")).toBe("sm:max-w-["+regular+"px]")
  subjects.a.parts.push({name:"French"},{name:"Sanskrit"})
  expect(subjectDialogWidth(base,"one")).toBe("sm:max-w-["+expanded+"px]")
  const widths=Object.values(subjects).map(sub=>columnNeeds([sub],!shared,single,true))
  expect(widths[0]+widths[1]+1).toBeLessThanOrEqual(expanded)
})

it("uses the smaller width when a single section needs no count controls",()=>{
  const base={shared:false,subjects:{},sections:{one:{single:true,ids:[]}}}
  expect(subjectDialogWidth(base,"one")).toBe("sm:max-w-[760px]")
})
