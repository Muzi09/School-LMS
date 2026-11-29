export function sectionDisplayName(name) {
  return (name || "").trim().replace(/^section\s+/i, "")
}

export function compactClassSectionName(className, sectionName) {
  const name = (className || "").trim()
  const section = sectionDisplayName(sectionName)
  const grade = name.match(/^(?:(?:class|grade)\s+)?(\d+)(?:st|nd|rd|th)?$/i)
  if (grade && /^[a-z]$/i.test(section)) return grade[1] + section
  return [grade?.[1] || name, section].filter(Boolean).join(" ")
}
