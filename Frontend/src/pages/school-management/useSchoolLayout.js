import { useEffect, useRef, useState } from "react"
import { useAuth } from "@/context/authState"

export function useSchoolLayout(params, ready) {
  const { user } = useAuth()
  const key = "school-layout/" + user.school_id + "/" + user.id
  const [layout, setLayout] = useState(() => {
    let saved = {view:"Matrix",wing:"all",classId:null}
    try { saved = JSON.parse(localStorage.getItem(key) || "{}") || {} } catch { /* Private browsing */ }
    return {
      view: saved.view==="Teachers" ? "Teachers" : "Matrix",
      wing: saved.wing ?? "all", classId: saved.classId ?? null,
    }
  })
  const save = patch => {
    const next = { ...layout, ...patch }
    setLayout(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* In-memory layout */ }
  }
  const linked = params.has("sectionId") || params.has("subjectId")
  const [search, setSearch] = useState(() => {
    if (linked || (params.has("classId") && params.get("classId") !== String(layout.classId)) ||
      (params.has("wing") && params.get("wing") !== String(layout.wing))) return ""
    try { return sessionStorage.getItem(key + "/search") || "" } catch { return "" }
  })
  const filter = value => {
    setSearch(value)
    try { sessionStorage.setItem(key + "/search", value) } catch { /* Private browsing */ }
  }
  const [full, expand] = useState(false)
  const root = useRef(null)
  const view = linked ? "Matrix" : layout.view
  const position = [key,view,params.get("wing") || layout.wing,params.get("classId") || layout.classId].join("/")
  useEffect(() => {
    if (!ready || linked || !root.current) return
    const nodes = root.current.querySelectorAll("[data-school-scroll]")
    const cleanup = []
    for (const node of nodes) {
      const id = position + "/" + node.dataset.schoolScroll
      try {
        const [left,top] = JSON.parse(sessionStorage.getItem(id) || "[0,0]")
        node.scrollLeft = left
        node.scrollTop = top
      } catch { /* Private browsing */ }
      const store = () => {
        try { sessionStorage.setItem(id,JSON.stringify([node.scrollLeft,node.scrollTop])) } catch { /* Private browsing */ }
      }
      node.addEventListener("scroll",store)
      cleanup.push(() => node.removeEventListener("scroll",store))
    }
    return () => cleanup.forEach(fn => fn())
  }, [ready,linked,position])
  useEffect(() => {
    if (!full) return
    const escape = event => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector('[role="dialog"],[role="listbox"],[role="menu"]')) expand(false)
    }
    document.addEventListener("keydown",escape)
    return () => document.removeEventListener("keydown",escape)
  }, [full])
  return { layout, save, view, full, expand, search, filter, root }
}
