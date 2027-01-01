// Use the saved settings to keep the dialog stable while editing.
export function subjectDialogWidth(base,sectionId){
  const separate=!base.shared && Object.keys(base.sections).length>1
  if(!base.sections[sectionId].single) return separate?"sm:max-w-[1200px]":"sm:max-w-[1120px]"
  return separate?"sm:max-w-[1040px]":"sm:max-w-[940px]"
}

// Reserve space for each category's controls. Long subject names wrap within their column.
export function columnNeeds(showSections,single){
  return 390+(showSections?50:0)+(single?0:84)
}
