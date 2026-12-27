// Size from the saved section so typing, filtering and unsaved settings never resize the dialog.
export function subjectDialogWidth(base,sectionId){
  const row=base.sections[sectionId]
  const counts=!base.shared && Object.keys(base.sections).length>1
  const items=row.ids.map(id=>base.subjects[id])
  const twoLists=items.some(s=>s.academic) && items.some(s=>!s.academic)
  const moreSpace=twoLists && items.some(s=>s.parts.length || s.name.length>22)
  if(counts && !row.single) return moreSpace?"sm:max-w-[1020px]":"sm:max-w-[940px]"
  if(counts || !row.single) return moreSpace?"sm:max-w-[920px]":"sm:max-w-[860px]"
  return moreSpace?"sm:max-w-[820px]":"sm:max-w-[760px]"
}

// The name, section count, Parallel, room and action cells share this budget.
export function columnNeeds(items,showSections,single,arrange){
  const nameWidth=Math.max(items.some(sub=>sub.parts.length)?188:144,...items.flatMap(sub=>[
    sub.name.length*7.3+(sub.parts.length?76:0),
    ...sub.parts.map(p=>p.name.length*7.3+28)
  ]))
  return Math.ceil(nameWidth+88+(showSections?50:0)+(single?0:84)+(arrange?88:36))
}
