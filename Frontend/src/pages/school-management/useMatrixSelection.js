import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { teacherId } from "./schoolWorkspace"
import { makeCells, pasteCells, rectangle } from "./assignmentTools"
import { matrixKeys } from "./matrixTools"

export function useMatrixSelection(grade,rows,sections,workspace,unavailable) {
  const [keys,setKeys]=useState([])
  const [preview,showRange]=useState([])
  const anchor=useRef(null)
  const drag=useRef(null)
  const cells=makeCells(grade,rows,sections)
  const index=new Map(cells.map(c=>[c.key,c]))
  const selected=keys.map(key=>index.get(key)).filter(Boolean)
  const reset=()=>{setKeys([]);anchor.current=null}
  const choosing=!!selected.length
  const notify=workspace?.selecting
  useEffect(()=>{
    notify?.(choosing)
    if(!choosing) return
    function escape(e) {
      if(e.key==="Escape" && !document.querySelector('[role="dialog"],[role="menu"]')) {
        setKeys([]);anchor.current=null
      }
    }
    function outside(e) {
      if(e.target.closest("[data-selection-bar], [role=dialog], [role=menu], td[data-cell], [data-select-group]")) return
      setKeys([])
      anchor.current=null
    }
    document.addEventListener("pointerdown",outside,true)
    document.addEventListener("keydown",escape)
    return ()=>{
      notify?.(false)
      document.removeEventListener("pointerdown",outside,true)
      document.removeEventListener("keydown",escape)
    }
  },[choosing,notify])
  function group(predicate) {
    if(unavailable) return
    const items=cells.filter(predicate)
    anchor.current=items[0]?.key
    setKeys(items.map(item=>item.key))
  }
  const cellAt=e=>{
    if (!e.currentTarget.contains(e.target) || e.target.closest("[data-room],[data-subject-select]")) return
    return index.get(e.target.closest("td[data-cell]")?.dataset.cell)
  }
  // In a mixed class adjacent cells may represent different subjects.
  function dragRange(source,target) {
    const min=Math.min(source.x,target.x), max=Math.max(source.x,target.x)
    return cells.filter(c=>c.subject.id===source.subject.id && c.x>=min && c.x<=max)
  }
  function select(c,range) {
    const start=index.get(anchor.current)
    if (range && start) setKeys(rectangle(cells,start,c).map(item=>item.key))
    else {
      anchor.current=c.key
      setKeys(selected.some(item=>item.key===c.key) ? selected.filter(item=>item!==c).map(item=>item.key) : [...selected.map(item=>item.key),c.key])
    }
  }
  function copy(items) {
    const first=items[0]
    if (!first || items.some(c=>!teacherId(c.subject))) return toast.error("Select assigned teachers to copy.")
    workspace.copy(items.map(c=>({dx:c.x-first.x,dy:c.y-first.y,id:teacherId(c.subject),subject:c.subject.id})))
    toast.success(items.length===1?"Teacher copied":"Copied "+items.length+" assignments")
    reset()
  }
  function review(items) {
    if (items.length) workspace.review({cells:items,pick:false})
  }
  function paste(items) {
    try { review(pasteCells(cells,items,workspace.clipboard)) }
    catch (err) {toast.error(err.message)}
  }
  function clear(items) {review(items.map(c=>({...c,next:null})))}
  const handlers={
    onClickCapture(e) {
      const cell=cellAt(e)
      if (!cell || unavailable) return
      if (selected.length || e.ctrlKey || e.metaKey || e.shiftKey) {
        e.stopPropagation()
        e.preventDefault()
        e.target.closest("td").querySelector("button")?.focus()
        select(cell,e.shiftKey)
      } else anchor.current=cell.key
    },
    onKeyDownCapture(e) {
      const c=cellAt(e)
      if (unavailable || e.target.getAttribute("aria-expanded")==="true") return
      if (!c && (!selected.length || !e.target.closest("[data-select-group],[data-subject-select]"))) return
      const items=selected.length ? selected : [c]
      const mod=e.ctrlKey || e.metaKey
      let action
      if (mod && e.key.toLowerCase()==="a") action=()=>group(()=>true)
      if (mod && e.key.toLowerCase()==="z") action=e.shiftKey?workspace.redo:workspace.undo
      if (mod && e.key.toLowerCase()==="y") action=workspace.redo
      if (mod && e.key.toLowerCase()==="c") action=()=>copy(items)
      if (mod && e.key.toLowerCase()==="v" && workspace.clipboard.length) action=()=>paste(items)
      if (e.key==="Delete") action=()=>clear(items)
      if (e.key==="Escape") action=reset
      if (c && e.key===" " && (mod || selected.length)) action=()=>select(c,e.shiftKey)
      if (e.key==="Enter" && selected.length) action=()=>workspace.review({pick:true,cells:selected})
      if (!action) {
        if(!c) return
        matrixKeys(e)
        if (e.shiftKey && e.key.startsWith("Arrow")) {
          const next=index.get(document.activeElement?.closest("td")?.dataset.cell)
          if (next) {
            if (!selected.length) anchor.current=c.key
            select(next,true)
          }
        }
        return
      }
      e.preventDefault()
      e.stopPropagation()
      action()
    },
    onDragStart(e) {
      const c=cellAt(e)
      if (!c || unavailable) return e.preventDefault()
      drag.current={...c,rect:e.shiftKey}
      e.dataTransfer.effectAllowed="copy"
      e.dataTransfer.setData("text/plain",c.subject.teacher?.name || "Teacher")
    },
    onDragOver(e) {
      const c=cellAt(e),start=drag.current
      if(!c || !start) return
      e.preventDefault()
      const range=start.rect || e.shiftKey || start.x===c.x ? rectangle(cells,start,c) : dragRange(start,c)
      showRange(range.map(item=>item.key))
    },
    onDrop(e) {
      if(!drag.current || !cellAt(e) || unavailable) return
      e.preventDefault()
      anchor.current=drag.current.key
      setKeys(preview)
      drag.current=null
      showRange([])
    },
    onDragEnd(){ showRange([]);drag.current=null },
  }
  return {handlers,group,selected,keys:preview.length?preview:keys,reset,clear}
}
