import { expect, it } from "vitest"
import { columnNeeds, subjectDialogWidth } from "./subjectLayout"

it.each([
  [true,true,940],
  [true,false,1120],
  [false,true,1040],
  [false,false,1200],
])("fits both subject tables with sharing %s and single room %s", (shared,single,width)=>{
  const base={shared,sections:{one:{single},two:{single}}}
  expect(subjectDialogWidth(base,"one")).toBe("sm:max-w-["+width+"px]")
  expect(2*columnNeeds(!shared,single)+1).toBeLessThanOrEqual(width)
})

it("reserves no section count space for a single section",()=>{
  const base={shared:false,sections:{one:{single:true}}}
  expect(subjectDialogWidth(base,"one")).toBe("sm:max-w-[940px]")
})
