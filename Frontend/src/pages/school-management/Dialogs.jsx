import { sectionDisplayName } from "@/lib/sectionNames"
import { useState, useMemo, useEffect, useRef } from "react"
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Combobox } from "@/components/ui/combobox"
import {
  AlertCircle,
  Trash2,
  Check,
  X,
  Plus,
  ArrowRightLeft,
  Edit2,
} from "lucide-react"
import { toast } from "sonner"
import { CURATED_HOUSE_PALETTE } from "@/constants"
import { InlineEditInput } from "./InlineEditInput"

// ==============================================================
// 1. Add Class Dialog
// ==============================================================
function AddClassForm({ onClose, onAddClass, wings = [], initialWingId, pending, error }) {
  const [name, setName] = useState("")
  const [wingId, setWingId] = useState(initialWingId ?? "")
  const formRef = useRef(null)
  const [sections, setSections] = useState([])
  const [isAddingSection, setIsAddingSection] = useState(true)
  const [newSectionName, setNewSectionName] = useState("")
  const [editingIndex, setEditingIndex] = useState(null)
  const [editingName, setEditingName] = useState("")
  const [sameForAllSections, setSameForAllSections] = useState(true)
  const [focusSectionInput, setFocusSectionInput] = useState(false)

  const classNameInputRef = useRef(null)

  useEffect(() => {
    // Focus Class Name field when the modal opens
    const timer = setTimeout(() => {
      classNameInputRef.current?.focus()
    }, 50)
    return () => clearTimeout(timer)
  }, [])

  const wingOptions = useMemo(() => {
    return [
      ...wings.map((w) => ({
        value: String(w.id),
        label: w.name,
      })),
    ]
  }, [wings])

  const handleSaveNewSection = () => {
    const trimmed = sectionDisplayName(newSectionName)
    if (!trimmed) return
    if (sections.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`Section '${trimmed}' is already added.`)
      return
    }
    setSections((prev) => [...prev, trimmed])
    setNewSectionName("")
    setIsAddingSection(false)
  }

  const handleStartEdit = (idx) => {
    setEditingIndex(idx)
    setEditingName(sections[idx])
  }

  const handleSaveEdit = (idx) => {
    const trimmed = sectionDisplayName(editingName)
    if (!trimmed) return
    if (sections.some((s, i) => i !== idx && s.toLowerCase() === trimmed.toLowerCase())) {
      toast.error(`Section '${trimmed}' already exists.`)
      return
    }
    setSections((prev) => prev.map((s, i) => (i === idx ? trimmed : s)))
    setEditingIndex(null)
    setEditingName("")
  }

  const handleCancelEdit = () => {
    setEditingIndex(null)
    setEditingName("")
  }

  const handleRemoveSection = (idxToRemove) => {
    if (editingIndex === idxToRemove) {
      handleCancelEdit()
    }
    setSections((prev) => prev.filter((_, idx) => idx !== idxToRemove))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (pending || !name.trim()) return

    let finalSections = [...sections]

    // If currently editing a section when submitting, commit edit
    if (editingIndex !== null && editingName.trim()) {
      const trimmed = sectionDisplayName(editingName)
      if (!finalSections.some((s, i) => i !== editingIndex && s.toLowerCase() === trimmed.toLowerCase())) {
        finalSections[editingIndex] = trimmed
      }
    }

    // If new section name is pending in input, include it
    const pendingSection = sectionDisplayName(newSectionName)
    if (
      pendingSection &&
      !finalSections.some((s) => s.toLowerCase() === pendingSection.toLowerCase())
    ) {
      finalSections.push(pendingSection)
    }

    if (finalSections.length === 0) {
      toast.error("Please add at least one section for this class.")
      return
    }

    if (!wingId) {
      toast.error("Select an academic wing.")
      return
    }

    onAddClass({
      name: name.trim(),
      wing_id: wingId,
      initial_sections: finalSections,
      same_for_all_sections: sameForAllSections,
    })
  }

  return (
    <>
      <div className="flex flex-col gap-1 pb-1">
        <DialogTitle className="text-[18px] font-semibold">Add class</DialogTitle>
        <DialogDescription>Choose a wing and add at least one section.</DialogDescription>
      </div>

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={pending} className="min-w-0 space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="class-name-input" className="block font-medium">Class name</label>
          <Input
            ref={classNameInputRef}
            id="class-name-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Class 1, Grade 10"
            className="h-10 text-sm rounded-xl px-3.5"
            autoFocus
          />
        </div>

        <div>
          <fieldset>
            <legend className="mb-1 font-medium">Academic wing</legend>
            <div className="flex max-h-36 flex-wrap gap-1 overflow-auto p-1">
              {wingOptions.map(option => <Button key={option.value} type="button"
                variant={String(wingId) === option.value ? "secondary" : "outline"}
                aria-pressed={String(wingId) === option.value} isDisabled={pending}
                className="h-auto min-h-10 max-w-full whitespace-normal rounded-lg py-1 [overflow-wrap:anywhere] aria-pressed:border-primary aria-pressed:text-primary"
                onPress={() => setWingId(option.value)}>
                {option.label}
              </Button>)}
              {!wingOptions.length && <p>Add an academic wing before creating a class.</p>}
            </div>
          </fieldset>
        </div>

        {/* Same Subjects in All Sections Checkbox */}
        <label className="flex items-center gap-2 cursor-pointer select-none group py-0.5">
          <input
            type="checkbox"
            checked={sameForAllSections}
            onChange={(e) => setSameForAllSections(e.target.checked)}
            className="size-4 rounded border-border text-primary focus:ring-primary/20 accent-primary cursor-pointer"
          />
          <span className="text-xs font-medium text-foreground group-hover:text-primary transition-colors">
            Same subjects in all sections
          </span>
        </label>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
              Sections {sections.length > 0 && `(${sections.length})`}
            </label>
            {!isAddingSection && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setIsAddingSection(true)
                  setFocusSectionInput(true)
                  setNewSectionName("")
                }}
                className="h-7 text-xs gap-1 font-semibold cursor-pointer shadow-2xs"
              >
                <Plus className="size-3" /> Add Section
              </Button>
            )}
          </div>

          {/* List of sections displayed as rows */}
          {sections.length > 0 && (
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-0.5">
              {sections.map((secName, idx) => {
                const isEditing = editingIndex === idx

                if (isEditing) {
                  return (
                    <InlineEditInput
                      key={idx}
                      value={editingName}
                      onChange={setEditingName}
                      onSave={() => handleSaveEdit(idx)}
                      onCancel={handleCancelEdit}
                      placeholder="Section name..."
                      saveTitle="Save section"
                      disableSave={!editingName.trim()}
                      autoFocus
                    />
                  )
                }

                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 rounded-xl border border-border bg-card hover:bg-muted/30 transition-all group"
                  >
                    <span className="min-w-0 truncate text-xs font-semibold text-foreground sm:text-sm">
                      {secName}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(idx)}
                        className="size-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center cursor-pointer transition-colors"
                        title="Edit section"
                      >
                        <Edit2 className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(idx)}
                        className="size-7 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 flex items-center justify-center cursor-pointer transition-colors"
                        title="Delete section"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Empty state when no sections created yet and add input is closed */}
          {sections.length === 0 && !isAddingSection && (
            <div className="p-3.5 rounded-xl border border-dashed border-border text-center bg-muted/20 space-y-2">
              <p className="text-xs text-muted-foreground">
                No sections added yet. A class requires at least one section.
              </p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setIsAddingSection(true)
                  setFocusSectionInput(true)
                  setNewSectionName("")
                }}
                className="h-7 text-xs gap-1.5 font-medium rounded-lg cursor-pointer mx-auto"
              >
                <Plus className="size-3" /> Add First Section
              </Button>
            </div>
          )}

          {/* Add Section row */}
          {isAddingSection && (
            <InlineEditInput
              value={newSectionName}
              clickOutsideRef={formRef}
              onChange={setNewSectionName}
              onSave={handleSaveNewSection}
              onCancel={() => {
                setIsAddingSection(false)
                setFocusSectionInput(false)
                setNewSectionName("")
              }}
              placeholder="Section name"
              saveTitle="Add section"
              disableSave={!sectionDisplayName(newSectionName)}
              autoFocus={focusSectionInput}
            />
          )}
        </div>

        </fieldset>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 bg-popover py-2">
          <Button
            type="button"
            variant="outline"
            isDisabled={pending}
            onPress={onClose}
            className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isDisabled={pending || !wingId || !name.trim() || (sections.length === 0 && !sectionDisplayName(newSectionName))}
            className="h-10 px-6 text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
          >
            {pending ? "Adding…" : "Add class"}
          </Button>
        </div>
      </form>
    </>
  )
}

export function AddClassDialog({ isOpen, onClose, pending = false, onAddClass, wings, initialWingId, error }) {
  if (!isOpen) return null
  return <Dialog isOpen isDismissable={false} isKeyboardDismissDisabled={pending} showCloseButton={!pending}
    className="max-h-[92dvh] gap-3 overflow-auto pb-0 [&_.text-xs]:text-[13px]"
    onOpenChange={open => { if (!open && !pending) onClose() }}>
    <AddClassForm onAddClass={onAddClass} wings={wings} initialWingId={initialWingId}
      error={error} onClose={onClose} pending={pending}/>
  </Dialog>
}

// ==============================================================
// 2. Add Section Dialog
// ==============================================================
function AddSectionForm({ onClose, onAddSection, targetClass, pending, setPending }) {
  const formRef = useRef(null)
  const [failure, setFailure] = useState("")
  const [sections, setSections] = useState([])
  const [isAddingSection, setIsAddingSection] = useState(true)
  const [newSectionName, setNewSectionName] = useState("")

  const existingSectionNames = useMemo(() => {
    return (targetClass?.sections || []).map((s) => sectionDisplayName(s.name))
  }, [targetClass?.sections])

  const handleSaveNewSection = () => {
    const trimmed = sectionDisplayName(newSectionName)
    if (!trimmed) return
    if (
      existingSectionNames.some((s) => s.toLowerCase() === trimmed.toLowerCase()) ||
      sections.some((s) => s.toLowerCase() === trimmed.toLowerCase())
    ) {
      toast.error(`Section '${trimmed}' already exists in ${targetClass?.name}.`)
      return
    }
    setSections((prev) => [...prev, trimmed])
    setNewSectionName("")
  }

  const handleRemoveSection = (idxToRemove) => {
    setSections((prev) => prev.filter((_, idx) => idx !== idxToRemove))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!targetClass || pending) return

    let finalSections = [...sections]
    const pendingSection = sectionDisplayName(newSectionName)
    if (
      pendingSection &&
      !existingSectionNames.some((s) => s.toLowerCase() === pendingSection.toLowerCase()) &&
      !finalSections.some((s) => s.toLowerCase() === pendingSection.toLowerCase())
    ) {
      finalSections.push(pendingSection)
    }

    if (finalSections.length === 0) {
      toast.error("Please add at least one section.")
      return
    }

    setPending(true)
    setFailure("")
    const failed = []
    for (const name of finalSections) {
      try { await onAddSection(targetClass.id, { name }) }
      catch (err) { failed.push({name, message:err.message}) }
    }
    setPending(false)
    if (!failed.length) return onClose()
    setNewSectionName("")
    setSections(failed.map(f => f.name))
    setFailure("Only failed sections remain. " + failed.map(f => f.name + " · " + f.message).join(", "))
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base font-bold">Add Section</DialogTitle>
        <DialogDescription className="text-xs">
          Add one or more sections to {targetClass?.name}.
        </DialogDescription>
      </DialogHeader>

      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4 py-2">
        <fieldset disabled={pending} className="min-w-0 space-y-3">
        {existingSectionNames.length > 0 && (
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              Current Sections
            </span>
            <div className="flex flex-wrap gap-1 mt-1">
              {existingSectionNames.map((s, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-muted text-muted-foreground"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
              New Sections to Create {sections.length > 0 && `(${sections.length})`}
            </label>
            {!isAddingSection && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  setIsAddingSection(true)
                  setNewSectionName("")
                }}
                className="h-7 text-xs gap-1 font-semibold cursor-pointer shadow-2xs"
              >
                <Plus className="size-3" /> Add
              </Button>
            )}
          </div>

          {/* List of new sections */}
          {sections.length > 0 && (
            <div className="flex flex-wrap gap-1.5 p-2 rounded-xl border border-border bg-muted/20 items-center">
              {sections.map((secName, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-background border border-primary/30 text-primary shadow-2xs"
                >
                  <span className="font-mono">{secName}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(idx)}
                    className="size-3.5 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive flex items-center justify-center cursor-pointer transition-colors"
                    title="Remove section"
                  >
                    <X className="size-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Add Section row */}
          {isAddingSection && (
            <InlineEditInput
              value={newSectionName}
              clickOutsideRef={formRef}
              onChange={setNewSectionName}
              onSave={handleSaveNewSection}
              onCancel={() => {
                setIsAddingSection(false)
                setNewSectionName("")
              }}
              placeholder="Section name"
              saveTitle="Add section"
              disableSave={!sectionDisplayName(newSectionName)}
              autoFocus
            />
          )}
        </div>

        </fieldset>
        {failure && <p role="alert" className="text-destructive">{failure}</p>}
        <DialogFooter className="sticky bottom-0 flex items-center justify-end gap-3 bg-popover py-2">
          <Button
            type="button"
            variant="outline"
            isDisabled={pending}
            onPress={onClose}
            className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isDisabled={pending || (sections.length === 0 && !sectionDisplayName(newSectionName))}
            className="h-10 px-6 text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
          >
            {pending ? "Adding…" : "Add sections"}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

export function AddSectionDialog({ isOpen, onClose, onAddSection, targetClass }) {
  const [pending, setPending] = useState(false)
  return (
    <Dialog
      isOpen={isOpen}
      isDismissable={false} isKeyboardDismissDisabled={pending} showCloseButton={!pending}
      onOpenChange={(open) => !open && !pending && onClose()}
      className="max-h-[90dvh] overflow-auto sm:max-w-md"
    >
      {isOpen && (
        <AddSectionForm
          pending={pending} setPending={setPending}
          onClose={onClose}
          onAddSection={onAddSection}
          targetClass={targetClass}
        />
      )}
    </Dialog>
  )
}

// ==============================================================
// 3. Add Wing Dialog
// ==============================================================
function wingEmptiedBySelection(wings, selectedClassIds, destinationWingId) {
  const selected = new Set(selectedClassIds)
  return wings.find(wing =>
    wing.id !== destinationWingId &&
    wing.class_ids?.length > 0 &&
    wing.class_ids.every(id => selected.has(id))
  )
}

function AddWingForm({ onClose, onAddWing, classes = [], wings = [] }) {
  const [name, setName] = useState("")
  const [selectedClassIds, setSelectedClassIds] = useState([])

  const emptiedWing = wingEmptiedBySelection(wings, selectedClassIds)
  const canCreate = name.trim() && selectedClassIds.length > 0

  const toggleClass = (cid) => {
    setSelectedClassIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    )
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canCreate) return
    onAddWing({
      name: name.trim(),
      class_ids: selectedClassIds,
    })
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base font-bold">Add Academic Wing</DialogTitle>
        <DialogDescription className="text-xs">
          Create an academic wing (e.g. Primary, Middle, Secondary) and assign classes. Selecting a class from another wing will move it here.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
        <div className="space-y-1.5">
          <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">Wing Name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Primary Wing, Senior Secondary"
            className="h-10 text-sm rounded-xl px-3.5"
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">Assign Classes</label>
            <span className="text-[11px] font-mono text-muted-foreground">
              {selectedClassIds.length} of {classes.length} selected
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[55vh] sm:max-h-[480px] overflow-y-auto p-2 rounded-xl border border-border bg-muted/20">
            {classes.map((cls) => {
              const isChecked = selectedClassIds.includes(cls.id)
              const existingWing = wings.find((w) => (w.class_ids || []).includes(cls.id))

              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => toggleClass(cls.id)}
                  aria-pressed={isChecked}
                  className={`flex items-center justify-between p-2 rounded-lg text-xs text-left cursor-pointer transition-colors ${
                    isChecked
                      ? "bg-primary/10 border border-primary/40 text-primary font-medium"
                      : "bg-card hover:bg-accent/40 text-foreground border border-border"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <div
                      className={`size-3.5 rounded flex items-center justify-center border shrink-0 ${
                        isChecked
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-muted-foreground/40"
                      }`}
                    >
                      {isChecked && <Check className="size-2.5" />}
                    </div>
                    <span className="truncate">{cls.name}</span>
                  </div>

                  {existingWing && (
                    <span className="text-[9px] text-muted-foreground bg-muted px-1.5 py-0.2 rounded font-mono shrink-0 ml-1">
                      in {existingWing.name}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {emptiedWing && <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-foreground">
          Moving the selected last class(es) will also delete the empty {emptiedWing.name} wing.
        </p>}
        <DialogFooter className="pt-2 flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            isDisabled={!canCreate}
            className="h-10 px-6 text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
          >
            Create Wing
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

export function AddWingDialog({ isOpen, onClose, onAddWing, classes = [], wings = [] }) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-2xl"
    >
      {isOpen && (
        <AddWingForm
          onClose={onClose}
          onAddWing={onAddWing}
          classes={classes}
          wings={wings}
        />
      )}
    </Dialog>
  )
}

// ==============================================================
// 4. Add / Edit Subject Dialog
// ==============================================================
function SubjectForm({ onClose, subject, onSaveSubject, classes = [] }) {
  const isEditing = Boolean(subject?.id)
  const [name, setName] = useState(subject?.name || "")
  const [code, setCode] = useState(subject?.code || "")
  const [category, setCategory] = useState(subject?.category || "academic")
  const [isAcademic, setIsAcademic] = useState(
    subject?.is_academic !== undefined ? subject.is_academic : true
  )
  const [assignedClassIds, setAssignedClassIds] = useState(
    subject?.assigned_class_ids || []
  )

  const toggleClass = (cid) => {
    setAssignedClassIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    )
  }

  const selectAllClasses = () => {
    if (assignedClassIds.length === classes.length) {
      setAssignedClassIds([])
    } else {
      setAssignedClassIds(classes.map((c) => c.id))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) return

    onSaveSubject({
      id: subject?.id,
      name: name.trim(),
      code: code.trim() || null,
      category,
      is_academic: isAcademic,
      assigned_class_ids: assignedClassIds,
    })
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base font-bold">
          {isEditing ? "Edit Subject" : "Add Subject"}
        </DialogTitle>
        <DialogDescription className="text-xs">
          Edit the subject details and choose which classes include it.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">Subject Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mathematics"
              className="h-10 text-sm rounded-xl px-3.5"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">Code (Optional)</label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. MATH101"
              className="h-10 text-sm rounded-xl px-3.5"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">Category</label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setCategory("academic")
                setIsAcademic(true)
              }}
              className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                category === "academic"
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-accent/40"
              }`}
            >
              Academic
            </button>
            <button
              type="button"
              onClick={() => {
                setCategory("non_academic")
                setIsAcademic(false)
              }}
              className={`flex-1 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                category === "non_academic"
                  ? "bg-amber-600 text-white border-amber-500 shadow-xs"
                  : "bg-card border-border text-muted-foreground hover:text-foreground hover:bg-accent/40"
              }`}
            >
              Activity / Non-Academic
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">Add to classes</label>
            <button
              type="button"
              onClick={selectAllClasses}
              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              {assignedClassIds.length === classes.length ? "Deselect All" : "Select All"}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 rounded-xl border border-border bg-muted/20">
            {classes.map((cls) => {
              const isChecked = assignedClassIds.includes(cls.id)
              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => toggleClass(cls.id)}
                  className={`flex items-center gap-2 p-1.5 rounded-lg text-xs text-left cursor-pointer transition-colors ${
                    isChecked
                      ? "bg-primary/10 border border-primary/40 text-primary font-medium"
                      : "bg-card hover:bg-accent/40 text-foreground border border-border"
                  }`}
                >
                  <div
                    className={`size-3.5 rounded flex items-center justify-center border ${
                      isChecked
                        ? "bg-primary border-primary text-primary-foreground"
                        : "border-muted-foreground/40"
                    }`}
                  >
                    {isChecked && <Check className="size-2.5" />}
                  </div>
                  <span className="truncate">{cls.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        <DialogFooter className="pt-2 flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!name.trim()}
            className="h-10 px-6 text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
          >
            {isEditing ? "Save Changes" : "Create Subject"}
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

export function SubjectDialog({
  isOpen,
  onClose,
  subject,
  onSaveSubject,
  classes = [],
}) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-md"
    >
      {isOpen && (
        <SubjectForm
          onClose={onClose}
          subject={subject}
          onSaveSubject={onSaveSubject}
          classes={classes}
        />
      )}
    </Dialog>
  )
}

// ==============================================================
// 5. Add House Dialog
// ==============================================================
function AddHouseForm({ onClose, onAddHouse }) {
  const [name, setName] = useState("")
  const [color, setColor] = useState("#EF4444")

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    onAddHouse({
      name: name.trim(),
      color,
    })
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base font-bold">Add School House</DialogTitle>
        <DialogDescription className="text-xs">
          Set up a house for athletics and competitions (max 4).
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="space-y-4 py-2">
        <div className="space-y-1.5">
          <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">House Name</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Red House, Phoenix"
            className="h-10 text-sm rounded-xl px-3.5"
            autoFocus
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">House Color</label>
          <div className="flex flex-wrap gap-2 pt-1">
            {CURATED_HOUSE_PALETTE.map((pal) => (
              <button
                key={pal.name}
                type="button"
                onClick={() => setColor(pal.hex)}
                style={{ backgroundColor: pal.hex }}
                className={`size-6 rounded-full cursor-pointer transition-transform ${
                  color.toUpperCase() === pal.hex.toUpperCase()
                    ? "scale-125 ring-2 ring-primary shadow-xs"
                    : "hover:scale-110 opacity-70 hover:opacity-100"
                }`}
                title={pal.name}
              />
            ))}
          </div>
        </div>

        <DialogFooter className="pt-2 flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!name.trim()}
            className="h-10 px-6 text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
          >
            Add House
          </Button>
        </DialogFooter>
      </form>
    </>
  )
}

export function AddHouseDialog({ isOpen, onClose, onAddHouse }) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-sm"
    >
      {isOpen && <AddHouseForm onClose={onClose} onAddHouse={onAddHouse} />}
    </Dialog>
  )
}

// ==============================================================
// 7. Generic Confirmation Dialog
// ==============================================================
export function ConfirmDeleteDialog({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm Deletion",
  description = "Are you sure you want to delete this item? This action cannot be undone.",
  confirmLabel = "Delete",
  isLoading = false,
}) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-sm"
    >
      <DialogHeader className="space-y-2">
        <div className="flex items-center gap-2 text-destructive">
          <AlertCircle className="size-5 shrink-0" />
          <DialogTitle className="text-base font-bold text-foreground">{title}</DialogTitle>
        </div>
        <DialogDescription className="text-xs leading-relaxed">
          {description}
        </DialogDescription>
      </DialogHeader>

      <DialogFooter className="pt-4 border-t border-border/80 flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isLoading}
          className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={onConfirm}
          disabled={isLoading}
          className="h-10 px-6 text-sm font-semibold rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-sm gap-1.5 cursor-pointer"
        >
          <Trash2 className="size-4" />
          {confirmLabel}
        </Button>
      </DialogFooter>
    </Dialog>
  )
}

// ==============================================================
// 8. Change Class Wing Assignment Dialog
// ==============================================================
function ChangeClassWingForm({ onClose, targetClass, wings = [], onSaveWingAssignment }) {
  const [selectedWingId, setSelectedWingId] = useState(targetClass?.wing_id || "")

  const emptiedWing = wingEmptiedBySelection(wings, [targetClass.id], selectedWingId)

  const handleSave = () => {
    if (!selectedWingId) return
    onSaveWingAssignment(targetClass.id, selectedWingId)
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2.5">
          <div className="size-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ArrowRightLeft className="size-4" />
          </div>
          <div className="min-w-0">
            <DialogTitle className="text-base font-bold truncate">
              Wing Assignment: {targetClass?.name}
            </DialogTitle>
            <DialogDescription className="text-xs truncate">
              Choose the wing for this class and all its sections.
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <div className="space-y-3 py-2 min-w-0">
        <div className="space-y-1.5 min-w-0">
          <label className="text-xs font-semibold text-foreground">Select Academic Wing</label>
          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            {/* Wing Options */}
            {wings.map((w) => {
              const isSelected = selectedWingId === w.id
              const isCurrent = targetClass?.wing_id === w.id
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedWingId(w.id)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl border text-xs text-left cursor-pointer transition-all ${
                    isSelected
                      ? "bg-primary/10 border-primary/40 text-foreground font-semibold shadow-xs"
                      : "bg-card border-border text-foreground hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="size-2 rounded-full bg-primary shrink-0" />
                    <span className="truncate">{w.name}</span>
                    {isCurrent && (
                      <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono font-normal shrink-0">
                        Current
                      </span>
                    )}
                  </div>
                  {isSelected && <Check className="size-3.5 text-primary shrink-0" />}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {emptiedWing && <div role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-foreground">
        <p className="font-semibold">This is the last class in {emptiedWing.name}.</p>
        <p className="mt-1 text-muted-foreground">
          Moving it will also delete the empty {emptiedWing.name} wing. If the destination uses a different bell schedule, timetable lessons may need review.
        </p>
      </div>}
      <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-9 sm:h-10 px-4 text-xs sm:text-sm font-medium rounded-xl cursor-pointer flex-1 sm:flex-initial"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            isDisabled={!selectedWingId}
            className="h-9 sm:h-10 px-5 text-xs sm:text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer flex-1 sm:flex-initial"
          >
            {emptiedWing ? "Move & Delete Wing" : "Save Assignment"}
          </Button>
        </div>
      </DialogFooter>
    </>
  )
}

export function ChangeClassWingDialog({
  isOpen,
  onClose,
  targetClass,
  wings = [],
  onSaveWingAssignment,
}) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-md"
    >
      {isOpen && targetClass && (
        <ChangeClassWingForm
          onClose={onClose}
          targetClass={targetClass}
          wings={wings}
          onSaveWingAssignment={onSaveWingAssignment}
        />
      )}
    </Dialog>
  )
}

// ==============================================================
// 9. Delete Wing and Move Classes Dialog
// ==============================================================
function DeleteWingForm({ onClose, targetWing, wings = [], onConfirm, isPending = false }) {
  const [destinationWingId, setDestinationWingId] = useState("")
  const classCount = targetWing?.class_ids?.length || 0
  const destinationOptions = wings
    .filter((wing) => wing.id !== targetWing?.id)
    .map((wing) => ({ value: String(wing.id), label: wing.name }))
  const needsDestination = classCount > 0
  const canConfirm = !isPending && (!needsDestination || Boolean(destinationWingId))

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <Trash2 className="size-4" />
          </div>
          <div className="min-w-0">
            <DialogTitle className="truncate text-base font-bold">Delete Wing '{targetWing?.name}'?</DialogTitle>
            <DialogDescription className="text-xs">
              {needsDestination
                ? `Select where to move its ${classCount} class${classCount === 1 ? "" : "es"} before the wing is deleted.`
                : "This wing has no classes and can be deleted safely."}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      {needsDestination && <div className="space-y-3 py-2">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Destination wing</label>
          <Combobox
            options={destinationOptions}
            value={destinationWingId}
            onValueChange={(value) => setDestinationWingId(value || "")}
            placeholder={destinationOptions.length ? "Select destination wing" : "No other wing available"}
            className="h-10 w-full rounded-xl bg-background text-sm"
          />
        </div>
        <div className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p className="text-muted-foreground">
            Classes will be moved before this wing is deleted. If the destination uses a different bell schedule, existing timetable lessons may need review.
          </p>
        </div>
        {!destinationOptions.length && <p role="alert" className="text-xs text-destructive">
          Create another wing before deleting this one.
        </p>}
      </div>}

      <DialogFooter className="pt-2">
        <Button type="button" variant="outline" onClick={onClose} isDisabled={isPending} className="cursor-pointer">
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          onClick={() => onConfirm(targetWing.id, destinationWingId || null)}
          isDisabled={!canConfirm || (needsDestination && !destinationOptions.length)}
          className="cursor-pointer"
        >
          {isPending ? "Deleting…" : needsDestination ? "Move Classes & Delete Wing" : "Delete Wing"}
        </Button>
      </DialogFooter>
    </>
  )
}

export function DeleteWingDialog({
  isOpen,
  onClose,
  targetWing,
  wings = [],
  onConfirm,
  isPending = false,
}) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={(open) => !open && !isPending && onClose()} className="sm:max-w-md">
      {isOpen && targetWing && <DeleteWingForm
        onClose={onClose}
        targetWing={targetWing}
        wings={wings}
        onConfirm={onConfirm}
        isPending={isPending}
      />}
    </Dialog>
  )
}

// ==============================================================
// 10. Manage Wing Classes Dialog
// ==============================================================
function ManageWingClassesForm({
  onClose,
  targetWing,
  classes = [],
  wings = [],
  onSaveWingClasses,
}) {
  const [selectedClassIds, setSelectedClassIds] = useState(() => targetWing?.class_ids || [])

  const emptiedWing = wingEmptiedBySelection(wings, selectedClassIds, targetWing.id)
  const canSave = selectedClassIds.length > 0

  const toggleClass = (cid) => {
    setSelectedClassIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    )
  }

  const handleSave = () => {
    if (!canSave) return
    onSaveWingClasses(targetWing.id, selectedClassIds)
    onClose()
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-base font-bold">
          Manage Classes: {targetWing?.name}
        </DialogTitle>
        <DialogDescription className="text-xs">
          Select which classes belong to this wing. Selecting a class from another wing will move it here. To move an assigned class out, use its wing assignment.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3 py-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-foreground">Assigned Classes</label>
            <span className="text-[11px] font-mono text-muted-foreground">
              {selectedClassIds.length} of {classes.length} selected
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[55vh] sm:max-h-[480px] overflow-y-auto p-2 rounded-xl border border-border bg-muted/20">
            {classes.map((cls) => {
              const isChecked = selectedClassIds.includes(cls.id)
              const otherWing = wings.find(
                (w) => w.id !== targetWing.id && (w.class_ids || []).includes(cls.id)
              )
              const isCurrentlyHere = (targetWing.class_ids || []).includes(cls.id)

              return (
                <button
                  key={cls.id}
                  type="button"
                  onClick={() => toggleClass(cls.id)}
                  disabled={isCurrentlyHere}
                  aria-pressed={isChecked}
                  className={`flex items-center justify-between p-2 rounded-lg text-xs text-left cursor-pointer transition-colors ${
                    isChecked
                      ? "bg-primary/10 border border-primary/40 text-primary font-medium"
                      : "bg-card hover:bg-accent/40 text-foreground border border-border"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <div
                      className={`size-3.5 rounded flex items-center justify-center border shrink-0 ${
                        isChecked
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-muted-foreground/40"
                      }`}
                    >
                      {isChecked && <Check className="size-2.5" />}
                    </div>
                    <span className="truncate">{cls.name}</span>
                  </div>

                  {!isCurrentlyHere && otherWing && (
                    <span className="text-[9px] text-muted-foreground bg-muted px-1.5 py-0.2 rounded font-mono shrink-0 ml-1">
                      in {otherWing.name}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {emptiedWing && <p role="status" className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-foreground">
        Moving the selected last class(es) will also delete the empty {emptiedWing.name} wing.
      </p>}
      <DialogFooter className="pt-2 flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
        >
          Cancel
        </Button>
        <Button
          type="button"
          onClick={handleSave}
          isDisabled={!canSave}
          className="h-10 px-6 text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
        >
          Save Classes
        </Button>
      </DialogFooter>
    </>
  )
}

export function ManageWingClassesDialog({
  isOpen,
  onClose,
  targetWing,
  classes = [],
  wings = [],
  onSaveWingClasses,
}) {
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      className="sm:max-w-2xl"
    >
      {isOpen && targetWing && (
        <ManageWingClassesForm
          onClose={onClose}
          targetWing={targetWing}
          classes={classes}
          wings={wings}
          onSaveWingClasses={onSaveWingClasses}
        />
      )}
    </Dialog>
  )
}
