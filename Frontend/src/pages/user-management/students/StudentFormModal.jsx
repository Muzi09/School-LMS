import { sectionDisplayName } from "@/lib/sectionNames"
import React, { useState, useEffect } from "react"
import { useFormik } from "formik"
import {
  GraduationCap,
  User,
  AlertCircle,
  Loader2,
  BookOpen,
  Check,
} from "lucide-react"

import { useQuery } from "@tanstack/react-query"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { DatePicker } from "@/components/ui/date-picker"
import { useCreateStudent, useUpdateStudent } from "@/hooks/useStudents"
import { schoolConfigService } from "@/api/schoolConfigService"
import { calculateStudentRollNoApi } from "@/api/studentService"
import { getStudentValidationSchema } from "@/validations"
import { ModalHeader } from "@/components/common/ModalHeader"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"
import { toast } from "sonner"
import { Combobox } from "@/components/ui/combobox"
import { cn } from "@/lib/utils"

const STREAM_FALLBACK_SUBJECTS = {
  Science: {
    academic: [
      "English",
      "Physics",
      "Chemistry",
      "Mathematics",
      "Biology",
      "Computer Science/Informatics Practices",
    ],
    nonAcademic: ["Physical Education"],
  },
  Commerce: {
    academic: [
      "English",
      "Accountancy",
      "Business Studies",
      "Economics",
      "Mathematics",
      "Computer Science/Informatics Practices",
    ],
    nonAcademic: ["Physical Education"],
  },
  "Arts/Humanities": {
    academic: [
      "English",
      "History",
      "Political Science",
      "Geography",
      "Economics",
      "Sociology",
    ],
    nonAcademic: ["Physical Education"],
  },
  Arts: {
    academic: [
      "English",
      "History",
      "Political Science",
      "Geography",
      "Economics",
      "Sociology",
    ],
    nonAcademic: ["Physical Education"],
  },
  Humanities: {
    academic: [
      "English",
      "History",
      "Political Science",
      "Geography",
      "Economics",
      "Sociology",
    ],
    nonAcademic: ["Physical Education"],
  },
}

export function StudentFormModal({ isOpen, onClose, student = null }) {
  const isEdit = Boolean(student && student.id)

  const createStudentMutation = useCreateStudent()
  const updateStudentMutation = useUpdateStudent()
  const [serverError, setServerError] = useState("")

  const validationSchema = React.useMemo(() => getStudentValidationSchema(), [])

  const initialValues = React.useMemo(/** @returns {{ first_name: string, middle_name: string, last_name: string, login_mobile: string, email: string, roll_no: string, gender: number, date_of_birth: string, class_name: string, section: string, house: string, father_first_name: string, father_last_name: string, selected_subjects: string[] }} */ () => {
    const profile = student?.student_profile || {}
    return {
      first_name: student?.first_name || "",
      middle_name: profile.middle_name || "",
      last_name: student?.last_name || "",
      login_mobile: student?.login_mobile || "",
      email: student?.email || "",
      roll_no: profile.roll_no || "",
      gender: profile.gender ?? 1,
      date_of_birth: profile.date_of_birth || "",
      class_name: profile.class_name || "",
      section: profile.section || "",
      house: profile.house || "",
      father_first_name: profile.father_first_name || "",
      father_last_name: profile.father_last_name || "",
      selected_subjects: [],
    }
  }, [student])

  const { data: schoolClasses = [] } = useQuery({
    queryKey: ["schoolClasses"],
    queryFn: schoolConfigService.getClasses,
    staleTime: 5 * 60 * 1000,
  })

  const { data: schoolHouses = [] } = useQuery({
    queryKey: ["schoolHouses"],
    queryFn: schoolConfigService.getHouses,
    staleTime: 5 * 60 * 1000,
  })

  const formik = useFormik({
    initialValues,
    validationSchema,
    enableReinitialize: true,
    onSubmit: async (values) => {
      try {
        if (isEdit) {
          const updatePayload = {
            first_name: values.first_name.trim(),
            last_name: values.last_name.trim(),
            login_mobile: values.login_mobile.trim(),
            email: values.email?.trim() || null,
            profile: {
              middle_name: values.middle_name ? values.middle_name.trim() : null,
              roll_no: values.roll_no ? values.roll_no.trim() : undefined,
              gender: Number(values.gender),
              date_of_birth: values.date_of_birth,
              class_name: values.class_name.trim(),
              section: values.section.trim(),
              house: values.house.trim(),
              father_first_name: values.father_first_name.trim(),
              father_last_name: values.father_last_name.trim(),
            },
            subjects: isUntickedSameForAll ? values.selected_subjects : undefined,
          }
          await updateStudentMutation.mutateAsync({
            studentId: student.id,
            data: updatePayload,
          })
        } else {
          const createPayload = {
            first_name: values.first_name.trim(),
            last_name: values.last_name.trim(),
            login_mobile: values.login_mobile.trim(),
            email: values.email?.trim() || null,
            profile: {
              middle_name: values.middle_name ? values.middle_name.trim() : null,
              roll_no: values.roll_no ? values.roll_no.trim() : "",
              gender: Number(values.gender),
              date_of_birth: values.date_of_birth,
              class_name: values.class_name.trim(),
              section: values.section.trim(),
              house: values.house.trim(),
              father_first_name: values.father_first_name.trim(),
              father_last_name: values.father_last_name.trim(),
            },
            subjects: isUntickedSameForAll ? values.selected_subjects : undefined,
          }
          await createStudentMutation.mutateAsync(createPayload)
        }

        handleClose()
      } catch (err) {
        const errorMsg = err?.response?.data?.detail || err?.message || "Operation failed. Please try again."
        setServerError(errorMsg)
        toast.error(errorMsg)
      }
    },
  })

  const { setFieldValue } = formik
  const { first_name, last_name, class_name, section, selected_subjects } = formik.values
  useEffect(() => {
    if (!isOpen) return
    const firstName = first_name?.trim()
    const lastName = last_name?.trim()
    const className = class_name?.trim()
    const sectionName = section?.trim()
    if (!firstName || !lastName || !className || !sectionName) {
      if (!isEdit) setFieldValue("roll_no", "")
      return
    }
    let active = true
    const timer = setTimeout(async () => {
      try {
        const result = await calculateStudentRollNoApi({
          firstName, lastName, className, section: sectionName, studentId: isEdit ? student?.id : undefined,
        })
        if (active && result?.roll_no) setFieldValue("roll_no", result.roll_no)
      } catch {
        // Keep the previous preview when the calculation is unavailable.
      }
    }, 350)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [isOpen, first_name, last_name, class_name, section, isEdit, student?.id, setFieldValue])

  const handleClose = () => {
    createStudentMutation.reset?.()
    updateStudentMutation.reset?.()
    setServerError("")
    formik.resetForm({ values: initialValues })
    onClose()
  }

  React.useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden"
    } else {
      document.body.style.overflow = ""
    }
    return () => {
      document.body.style.overflow = ""
    }
  }, [isOpen])

  const currentClassObj = React.useMemo(() => {
    return schoolClasses.find((c) => c.name === formik.values.class_name)
  }, [schoolClasses, formik.values.class_name])

  const currentSectionObj = React.useMemo(() => {
    return currentClassObj?.sections?.find((s) => s.name === formik.values.section)
  }, [currentClassObj, formik.values.section])

  // Determine if this class has 'same for all sections' unticked during onboarding
  const isUntickedSameForAll = Boolean(
    formik.values.class_name &&
    formik.values.section &&
    (currentClassObj
      ? currentClassObj.same_for_all_sections === false
      : (formik.values.class_name.toLowerCase().includes("11") || formik.values.class_name.toLowerCase().includes("12")))
  )

  // Get and categorize available subjects for the selected section
  const { academicSubjects, nonAcademicSubjects } = React.useMemo(() => {
    if (!isUntickedSameForAll) {
      return { academicSubjects: [], nonAcademicSubjects: [] }
    }

    // 1. From API section data if available
    if (currentSectionObj?.subjects && currentSectionObj.subjects.length > 0) {
      const acad = currentSectionObj.subjects.filter(
        (s) => s.is_academic || s.category === "academic"
      )
      const nonAcad = currentSectionObj.subjects.filter(
        (s) => !s.is_academic && s.category !== "academic"
      )
      return { academicSubjects: acad, nonAcademicSubjects: nonAcad }
    }

    // 2. Stream fallback
    const secName = sectionDisplayName(formik.values.section)
    let fallback = STREAM_FALLBACK_SUBJECTS[secName]
    if (!fallback) {
      const lower = secName.toLowerCase()
      if (lower.includes("sci")) fallback = STREAM_FALLBACK_SUBJECTS.Science
      else if (lower.includes("comm")) fallback = STREAM_FALLBACK_SUBJECTS.Commerce
      else if (lower.includes("art") || lower.includes("hum")) fallback = STREAM_FALLBACK_SUBJECTS["Arts/Humanities"]
      else fallback = STREAM_FALLBACK_SUBJECTS.Science
    }

    const acad = (fallback.academic || []).map((name, i) => ({
      id: `fallback-acad-${i}`,
      name,
      is_academic: true,
      category: "academic",
    }))
    const nonAcad = (fallback.nonAcademic || []).map((name, i) => ({
      id: `fallback-nonacad-${i}`,
      name,
      is_academic: false,
      category: "non_academic",
    }))

    return { academicSubjects: acad, nonAcademicSubjects: nonAcad }
  }, [isUntickedSameForAll, currentSectionObj, formik.values.section])

  // Preselect the available subjects when the selected section changes.
  useEffect(() => {
    if (!isOpen || !isUntickedSameForAll) return
    const names = [...academicSubjects, ...nonAcademicSubjects].map((subject) => subject.name)
    if (names.length) setFieldValue("selected_subjects", names)
  }, [isOpen, isUntickedSameForAll, academicSubjects, nonAcademicSubjects, class_name, section, setFieldValue])

  const shouldClearSubjects = !isUntickedSameForAll && Boolean(selected_subjects?.length)
  useEffect(() => {
    if (shouldClearSubjects) setFieldValue("selected_subjects", [])
  }, [shouldClearSubjects, setFieldValue])

  const handleToggleSubject = (subjectName) => {
    const current = formik.values.selected_subjects || []
    if (current.includes(subjectName)) {
      formik.setFieldValue(
        "selected_subjects",
        current.filter((s) => s !== subjectName)
      )
    } else {
      formik.setFieldValue("selected_subjects", [...current, subjectName])
    }
  }

  const handleSelectAllSubjects = () => {
    const allNames = [...academicSubjects, ...nonAcademicSubjects].map((s) => s.name)
    formik.setFieldValue("selected_subjects", allNames)
  }

  const handleDeselectAllSubjects = () => {
    formik.setFieldValue("selected_subjects", [])
  }

  const isPending = createStudentMutation.isPending || updateStudentMutation.isPending
  const availableSections = currentClassObj?.sections || [
    { id: "A", name: "A" },
    { id: "B", name: "B" },
    { id: "C", name: "C" },
    { id: "D", name: "D" },
  ]

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-xs transition-opacity animate-in fade-in-0 duration-200"
        onClick={handleClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-card border border-border shadow-2xl rounded-2xl overflow-hidden z-10 animate-in fade-in-0 zoom-in-95 duration-200">
        {/* Header */}
        <ModalHeader
          icon={GraduationCap}
          title={isEdit ? "Edit Student Profile" : "Register New Student"}
          description={isEdit ? "Update personal and academic records" : "Add a new student to your school roster"}
          onClose={handleClose}
        />

        {/* Form */}
        <form onSubmit={formik.handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-6 sm:p-7 space-y-6">
            {serverError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" />
                <AlertTitle className="font-semibold">Error</AlertTitle>
                <AlertDescription className="text-xs">{serverError}</AlertDescription>
              </Alert>
            )}

            {/* Personal Info Section */}
            <div className="space-y-3.5">
              <h4 className="text-xs sm:text-sm font-semibold text-foreground uppercase tracking-wider flex items-center gap-2 border-b border-border/60 pb-2">
                <User className="size-4 text-primary" />
                <span>1. Personal & Contact Information</span>
              </h4>

              {/* Student Names */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="first_name" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    First Name
                  </label>
                  <Input
                    id="first_name"
                    name="first_name"
                    maxLength={50}
                    value={formik.values.first_name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={cn(
                      "h-10 text-sm rounded-xl px-3.5",
                      formik.touched.first_name && formik.errors.first_name && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.first_name && formik.errors.first_name && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.first_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="middle_name" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Middle Name <span className="text-muted-foreground font-normal text-xs">(Optional)</span>
                  </label>
                  <Input
                    id="middle_name"
                    name="middle_name"
                    maxLength={50}
                    value={formik.values.middle_name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={cn(
                      "h-10 text-sm rounded-xl px-3.5",
                      formik.touched.middle_name && formik.errors.middle_name && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.middle_name && formik.errors.middle_name && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.middle_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="last_name" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Last Name
                  </label>
                  <Input
                    id="last_name"
                    name="last_name"
                    maxLength={50}
                    value={formik.values.last_name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={cn(
                      "h-10 text-sm rounded-xl px-3.5",
                      formik.touched.last_name && formik.errors.last_name && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.last_name && formik.errors.last_name && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.last_name}
                    </p>
                  )}
                </div>
              </div>

              {/* Father's Names */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="father_first_name" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Father First Name
                  </label>
                  <Input
                    id="father_first_name"
                    name="father_first_name"
                    maxLength={50}
                    value={formik.values.father_first_name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={cn(
                      "h-10 text-sm rounded-xl px-3.5",
                      formik.touched.father_first_name && formik.errors.father_first_name && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.father_first_name && formik.errors.father_first_name && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.father_first_name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="father_last_name" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Father Last Name
                  </label>
                  <Input
                    id="father_last_name"
                    name="father_last_name"
                    maxLength={50}
                    value={formik.values.father_last_name}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={cn(
                      "h-10 text-sm rounded-xl px-3.5",
                      formik.touched.father_last_name && formik.errors.father_last_name && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.father_last_name && formik.errors.father_last_name && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.father_last_name}
                    </p>
                  )}
                </div>
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="login_mobile" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Login Mobile
                  </label>
                  <Input
                    id="login_mobile"
                    name="login_mobile"
                    maxLength={20}
                    value={formik.values.login_mobile}
                    onChange={(e) => {
                      const onlyNumbers = e.target.value.replace(/\D/g, "")
                      formik.setFieldValue("login_mobile", onlyNumbers)
                    }}
                    onBlur={formik.handleBlur}
                    placeholder="e.g. 9876543210"
                    className={cn(
                      "h-10 text-sm rounded-xl px-3.5 font-mono",
                      formik.touched.login_mobile && formik.errors.login_mobile && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.login_mobile && formik.errors.login_mobile && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.login_mobile}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="email" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Email Address <span className="text-muted-foreground font-normal text-xs">(Optional)</span>
                  </label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={formik.values.email}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={cn(
                      "h-10 text-sm rounded-xl px-3.5",
                      formik.touched.email && formik.errors.email && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.email && formik.errors.email && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.email}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Academic Profile Details */}
            <div className="space-y-3.5">
              <h4 className="text-xs sm:text-sm font-semibold text-foreground uppercase tracking-wider flex items-center gap-2 border-b border-border/60 pb-2">
                <GraduationCap className="size-4 text-primary" />
                <span>2. Academic Profile</span>
              </h4>

              {/* Exact Ordered Grid: Gender -> DOB -> Class -> Section -> House -> Roll No */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* 1. Gender */}
                <div>
                  <label htmlFor="gender" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Gender
                  </label>
                  <Combobox
                    id="gender"
                    name="gender"
                    value={formik.values.gender}
                    onValueChange={(val) => {
                      formik.setFieldValue("gender", Number(val))
                      formik.setFieldTouched("gender", true)
                    }}
                    options={[
                      { value: 1, label: "Male" },
                      { value: 2, label: "Female" },
                      { value: 3, label: "Other" },
                    ]}
                    placeholder="Select Gender"
                    className={cn(
                      formik.touched.gender && formik.errors.gender && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.gender && formik.errors.gender && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.gender}
                    </p>
                  )}
                </div>

                {/* 2. Date of Birth */}
                <div>
                  <label htmlFor="date_of_birth" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Date of Birth
                  </label>
                  <DatePicker
                    id="date_of_birth"
                    name="date_of_birth"
                    value={formik.values.date_of_birth}
                    onChange={(dateStr) => {
                      formik.setFieldValue("date_of_birth", dateStr)
                      // setFieldValue validates the newly selected value. Mark the
                      // field as touched without triggering a second validation
                      // against Formik's still-batched previous value.
                      formik.setFieldTouched("date_of_birth", true, false)
                    }}
                    className={cn(
                      formik.touched.date_of_birth && formik.errors.date_of_birth && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.date_of_birth && formik.errors.date_of_birth && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.date_of_birth}
                    </p>
                  )}
                </div>

                {/* 3. Class / Grade */}
                <div>
                  <label htmlFor="class_name" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Class / Grade
                  </label>
                  <Combobox
                    id="class_name"
                    name="class_name"
                    value={formik.values.class_name}
                    onValueChange={(selectedClass) => {
                      formik.setFieldValue("class_name", selectedClass)
                      formik.setFieldTouched("class_name", true)
                      const cls = schoolClasses.find((c) => c.name === selectedClass)
                      const defaultSection = cls?.sections?.[0]?.name || "A"
                      formik.setFieldValue("section", defaultSection)
                      formik.setFieldTouched("section", true)
                    }}
                    options={
                      schoolClasses.length > 0
                        ? schoolClasses.map((c) => ({ value: c.name, label: c.name }))
                        : Array.from({ length: 12 }, (_, i) => ({
                            value: `Class ${i + 1}`,
                            label: `Class ${i + 1}`,
                          }))
                    }
                    placeholder="Select Class"
                    className={cn(
                      formik.touched.class_name && formik.errors.class_name && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.class_name && formik.errors.class_name && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.class_name}
                    </p>
                  )}
                </div>

                {/* 4. Section (Always Dropdown, Disabled if Class not selected) */}
                <div>
                  <label htmlFor="section" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Section
                  </label>
                  <Combobox
                    id="section"
                    name="section"
                    disabled={!formik.values.class_name}
                    value={formik.values.section}
                    onValueChange={(val) => {
                      formik.setFieldValue("section", val)
                      formik.setFieldTouched("section", true)
                    }}
                    options={availableSections.map((s) => ({
                      value: s.name,
                      label: sectionDisplayName(s.name),
                    }))}
                    placeholder={!formik.values.class_name ? "Select class first" : "Select Section"}
                    className={cn(
                      formik.touched.section && formik.errors.section && "border-destructive/80 ring-1 ring-destructive/30"
                    )}
                  />
                  {formik.touched.section && formik.errors.section && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.section}
                    </p>
                  )}
                </div>

                {/* 5. House */}
                <div>
                  <label htmlFor="house" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    House
                  </label>
                  
                    <Combobox
                      id="house"
                      name="house"
                      value={formik.values.house}
                      onValueChange={(val) => {
                        formik.setFieldValue("house", val)
                        formik.setFieldTouched("house", true)
                      }}
                      options={schoolHouses.map((h) => ({
                        value: h.name,
                        label: h.name,
                      }))}
                      placeholder="Select House"
                      clearable={true}
                      className={cn(
                        formik.touched.house && formik.errors.house && "border-destructive/80 ring-1 ring-destructive/30"
                      )}
                    />
                  {formik.touched.house && formik.errors.house && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.house}
                    </p>
                  )}
                </div>

                {/* 6. Roll No */}
                <div>
                  <label htmlFor="roll_no" className="text-xs sm:text-sm font-medium text-foreground block mb-0.5">
                    Roll Number <span className="text-muted-foreground font-normal text-xs">(Auto-generated)</span>
                  </label>
                  <Input
                    id="roll_no"
                    name="roll_no"
                    readOnly
                    tabIndex={-1}
                    value={formik.values.roll_no}
                    className="h-10 text-sm rounded-xl px-3.5 font-mono bg-muted/40 cursor-not-allowed select-none text-muted-foreground focus-visible:ring-0 focus-visible:border-transparent"
                  />
                  {formik.touched.roll_no && formik.errors.roll_no && (
                    <p className="text-[11px] font-medium text-destructive mt-1 leading-tight">
                      {formik.errors.roll_no}
                    </p>
                  )}
                </div>
              </div>

              {/* Subject Selection: Rendered ONLY when 'same for all section' was unticked for this class */}
              {isUntickedSameForAll && (academicSubjects.length > 0 || nonAcademicSubjects.length > 0) && (
                <div className="space-y-4 pt-3 animate-in fade-in-0 duration-200">
                  <div className="flex items-center justify-between border-b border-border/60 pb-2 w-full">
                    <h4 className="text-xs sm:text-sm font-semibold text-foreground uppercase tracking-wider flex items-center gap-2">
                      <BookOpen className="size-4 text-primary" />
                      <span>Choose the subjects taught to this student</span>
                    </h4>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSelectAllSubjects}
                        className="text-xs font-medium text-primary hover:underline cursor-pointer px-2 py-0.5 rounded hover:bg-primary/10 transition-colors"
                      >
                        Select All
                      </button>
                      <span className="text-muted-foreground/40 text-xs">•</span>
                      <button
                        type="button"
                        onClick={handleDeselectAllSubjects}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer px-2 py-0.5 rounded hover:bg-muted transition-colors"
                      >
                        Clear All
                      </button>
                    </div>
                  </div>

                  {/* Separation between Academic and Non-Academic Subjects */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Academic Subjects Card */}
                    {academicSubjects.length > 0 && (
                      <div className="rounded-2xl border border-blue-500/20 bg-blue-500/[0.02] p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-blue-500/10">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-blue-500" />
                            <h5 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                              Academic Subjects
                            </h5>
                          </div>
                          <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md font-mono">
                            {formik.values.selected_subjects?.filter((n) => academicSubjects.some((s) => s.name === n)).length} / {academicSubjects.length}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          {academicSubjects.map((sub) => {
                            const isChecked = formik.values.selected_subjects?.includes(sub.name)
                            return (
                              <div
                                key={sub.id || sub.name}
                                onClick={() => handleToggleSubject(sub.name)}
                                className={cn(
                                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-all duration-150 select-none",
                                  isChecked
                                    ? "bg-blue-500/10 border-blue-500/30 text-foreground shadow-xs"
                                    : "bg-card/60 border-border/60 text-muted-foreground hover:border-border hover:bg-card"
                                )}
                              >
                                <div
                                  className={cn(
                                    "size-4.5 rounded-md flex items-center justify-center border transition-all shrink-0",
                                    isChecked
                                      ? "bg-blue-600 border-blue-600 text-white"
                                      : "border-muted-foreground/40 bg-background"
                                  )}
                                >
                                  {isChecked && <Check className="size-3.5 stroke-[3]" />}
                                </div>
                                <span className="truncate flex-1 font-medium">{sub.name}</span>
                                {sub.code && (
                                  <span className="text-[10px] font-mono text-muted-foreground px-1.5 py-0.5 rounded bg-muted/60">
                                    {sub.code}
                                  </span>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Non-Academic Subjects Card */}
                    {nonAcademicSubjects.length > 0 && (
                      <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.02] p-4 space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-emerald-500/10">
                          <div className="flex items-center gap-2">
                            <span className="size-2 rounded-full bg-emerald-500" />
                            <h5 className="text-xs font-semibold text-foreground uppercase tracking-wider">
                              Non-Academic Subjects
                            </h5>
                          </div>
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md font-mono">
                            {formik.values.selected_subjects?.filter((n) => nonAcademicSubjects.some((s) => s.name === n)).length} / {nonAcademicSubjects.length}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2">
                          {nonAcademicSubjects.map((sub) => {
                            const isChecked = formik.values.selected_subjects?.includes(sub.name)
                            return (
                              <div
                                key={sub.id || sub.name}
                                onClick={() => handleToggleSubject(sub.name)}
                                className={cn(
                                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-all duration-150 select-none",
                                  isChecked
                                    ? "bg-emerald-500/10 border-emerald-500/30 text-foreground shadow-xs"
                                    : "bg-card/60 border-border/60 text-muted-foreground hover:border-border hover:bg-card"
                                )}
                              >
                                <div
                                  className={cn(
                                    "size-4.5 rounded-md flex items-center justify-center border transition-all shrink-0",
                                    isChecked
                                      ? "bg-emerald-600 border-emerald-600 text-white"
                                      : "border-muted-foreground/40 bg-background"
                                  )}
                                >
                                  {isChecked && <Check className="size-3.5 stroke-[3]" />}
                                </div>
                                <span className="truncate flex-1 font-medium">{sub.name}</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 p-6 pt-4 border-t border-border/80 bg-background">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
              className="h-10 px-5 text-sm font-medium rounded-xl cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="h-10 px-6 text-sm font-semibold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm cursor-pointer"
            >
              {isPending ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  <span>Saving...</span>
                </span>
              ) : isEdit ? (
                "Save Changes"
              ) : (
                "Register Student"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

