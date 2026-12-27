import { PageHeader } from "@/components/common/PageHeader"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  AlertCircle,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Hash,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Palette,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react"
import { toast } from "sonner"

import { authService } from "@/api/authService"
import { useAuth } from "@/context/authState"
import { SchoolLogo } from "@/components/common/SchoolLogo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

function formatDateDisplay(isoDate) {
  if (!isoDate) return "N/A"
  const parsed = new Date(isoDate + (isoDate.length === 10 ? "T00:00:00" : ""))
  if (Number.isNaN(parsed.getTime())) return isoDate
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function formatTime12h(hhmm) {
  if (!hhmm) return ""
  const [hStr, mStr] = hhmm.split(":")
  const hour24 = Number(hStr)
  const minute = Number(mStr)
  if (Number.isNaN(hour24) || Number.isNaN(minute)) return hhmm
  const suffix = hour24 >= 12 ? "PM" : "AM"
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12
  return `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")} ${suffix}`
}

function formatShiftDuration(start, end) {
  if (!start || !end) return null
  const [sh, sm] = start.split(":").map(Number)
  const [eh, em] = end.split(":").map(Number)
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return null
  const diff = eh * 60 + em - (sh * 60 + sm)
  if (diff <= 0) return null
  const hrs = Math.floor(diff / 60)
  const mins = diff % 60
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`
}

function PasswordInput({
  id,
  label,
  placeholder,
  value,
  onChange,
  visible,
  onToggleVisible,
  autoComplete,
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-xs font-semibold text-foreground block">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className="h-10 rounded-xl pr-10 text-sm"
        />
        <button
          type="button"
          onClick={onToggleVisible}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 size-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  )
}

function InfoTile({ icon: Icon, label, value, mono = false }) {
  return (
    <div className="flex items-start gap-3 p-3.5 rounded-xl border border-border/80 bg-muted/20">
      <div className="size-9 rounded-lg bg-background border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        <span className="text-[11px] font-medium text-muted-foreground block">{label}</span>
        <span
          className={cn(
            "text-sm font-semibold text-foreground break-words block mt-0.5",
            mono && "font-mono"
          )}
        >
          {value || "N/A"}
        </span>
      </div>
    </div>
  )
}

export function MyProfile() {
  const { user } = useAuth()

  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["myProfile"],
    queryFn: () => authService.getProfile(),
    staleTime: 30000,
  })

  // Change password state
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [showConfirmPw, setShowConfirmPw] = useState(false)
  const [pwSubmitting, setPwSubmitting] = useState(false)
  const [pwError, setPwError] = useState("")
  const [pwSuccess, setPwSuccess] = useState("")

  const fullName =
    profile?.full_name ||
    (user ? `${user.first_name || ""} ${user.last_name || ""}`.trim() : "") ||
    "User"
  const designation =
    profile?.designation || (user?.role === 1 ? "Principal" : "Teacher")
  const initials =
    `${(profile?.first_name || user?.first_name || "")[0] || ""}${(profile?.last_name || user?.last_name || "")[0] || ""}`.toUpperCase() ||
    "U"

  const role = profile?.role ?? user?.role
  const staff = profile?.staff_details ?? null
  const principal = profile?.principal_details ?? null

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    setPwError("")
    setPwSuccess("")

    if (!currentPassword) {
      setPwError("Please enter your current password.")
      return
    }
    if (newPassword.length < 8) {
      setPwError("New password must be at least 8 characters long.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError("New password and confirm password do not match.")
      return
    }
    if (newPassword === currentPassword) {
      setPwError("New password must be different from your current password.")
      return
    }

    setPwSubmitting(true)
    try {
      const res = await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      const msg = res?.message || "Password updated successfully."
      setPwSuccess(msg)
      toast.success(msg)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
    } catch (err) {
      const msg = err?.message || "Failed to update password."
      setPwError(msg)
    } finally {
      setPwSubmitting(false)
    }
  }

  const roleClassificationTone = staff
    ? staff.is_academic && staff.is_non_academic
      ? "bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30"
      : staff.is_non_academic
        ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
    : "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30"

  return (
    <div className="space-y-6 pb-8 animate-in fade-in-0 duration-200">
      <PageHeader title="My Profile" />
      {/* ─── Header: Full Name + Designation ──────────────────────────────── */}
      <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-gradient-to-br from-[#1d1a4b] via-[#312e73] to-[#242058] text-white p-6 sm:p-8 shadow-xl shadow-[#312e73]/10">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -top-20 -right-16 size-64 rounded-full bg-[#bad701]/12 blur-3xl" />
          <div className="absolute -bottom-20 -left-16 size-64 rounded-full bg-[#ea520f]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {role === 1 ? (
                <SchoolLogo
                  src={profile?.school_emblem_url || user?.school_emblem_url}
                  alt={profile?.school_name || "School Emblem"}
                  variant="featured"
                  className="size-16 sm:size-20"
                />
              ) : (
                <div className="size-16 sm:size-20 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-xs flex items-center justify-center text-2xl font-extrabold tracking-tight text-white shadow-inner">
                  {initials}
                </div>
              )}
              <span
                title="Active"
                className="absolute -bottom-0.5 -right-0.5 size-4 rounded-full bg-emerald-400 border-2 border-[#242058]"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  {fullName}
                </h2>
                <Badge className="bg-white/15 hover:bg-white/20 text-white border border-white/20 gap-1.5 font-semibold px-2.5 py-0.5">
                  <Briefcase className="size-3.5 text-[#bad701]" />
                  <span>{designation}</span>
                </Badge>
              </div>
              <p className="text-sm text-white/80 mt-1">
                {profile?.school_name || user?.school_name || "School LMS"}
              </p>

              <div className="flex flex-wrap items-center gap-2 mt-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
                  <span className="size-1.5 rounded-full bg-emerald-400" />
                  {profile?.is_active !== false ? "Active Account" : "Inactive"}
                </span>

                {staff?.staff_id && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-xs font-mono font-semibold text-white/90">
                    <Hash className="size-3" />
                    Staff ID: {staff.staff_id}
                  </span>
                )}

                {principal?.school_code && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-xs font-mono font-semibold text-white/90">
                    <Hash className="size-3" />
                    Affiliation Code: {principal.school_code}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="py-10 flex items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            <span className="text-sm font-medium">Loading your profile details...</span>
          </CardContent>
        </Card>
      )}

      {isError && (
        <div className="p-4 rounded-2xl border border-destructive/30 bg-destructive/10 text-destructive flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm font-medium">
            <AlertCircle className="size-4.5 shrink-0" />
            <span>{error?.message || "Failed to load full profile details."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="cursor-pointer">
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ─── Left Column: Profile Details ──────────────────────────────── */}
        <div className="lg:col-span-7 space-y-6">
          {/* Contact Information */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Phone className="size-4 text-primary" />
                <span>Contact Information</span>
              </CardTitle>
              <CardDescription>
                Your registered account email and mobile number
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <InfoTile
                icon={Mail}
                label="Email Address"
                value={profile?.email || user?.email || "Not provided"}
              />
              <InfoTile
                icon={Phone}
                label="Mobile Number"
                value={profile?.login_mobile || user?.login_mobile || "Not provided"}
                mono
              />
            </CardContent>
          </Card>

          {/* Staff-Specific Profile Details */}
          {role === 2 && staff && (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BadgeCheck className="size-4 text-primary" />
                    <span>Staff Identity &amp; Personal Details</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <InfoTile
                    icon={Hash}
                    label="Staff ID"
                    value={staff.staff_id}
                    mono
                  />
                  <InfoTile
                    icon={User}
                    label="Gender"
                    value={staff.gender_label}
                  />
                  <InfoTile
                    icon={Calendar}
                    label="Date of Birth"
                    value={formatDateDisplay(staff.date_of_birth)}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Layers className="size-4 text-primary" />
                        <span>Role &amp; Wing Assignments</span>
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Academic classification and assigned school wings with classes
                      </CardDescription>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn("font-semibold px-3 py-1 text-xs", roleClassificationTone)}
                    >
                      {staff.role_classification}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {staff.wings && staff.wings.length > 0 ? (
                    <div className="space-y-3">
                      {staff.wings.map((wing) => (
                        <div
                          key={wing.id}
                          className="p-4 rounded-xl border border-border/80 bg-muted/20 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-foreground">
                              {wing.name}
                            </span>
                            <Badge variant="secondary" className="text-[11px] font-semibold">
                              {wing.classes.length}{" "}
                              {wing.classes.length === 1 ? "Class" : "Classes"}
                            </Badge>
                          </div>

                          {wing.classes.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {wing.classes.map((cls) => (
                                <span
                                  key={cls}
                                  className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-background border border-border text-foreground"
                                >
                                  {cls}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground">
                              No classes mapped to this wing yet.
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                      {staff.is_academic
                        ? "No specific wings have been assigned yet."
                        : "Wing assignments are not applicable for Non-Academic staff."}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Clock className="size-4 text-primary" />
                    <span>Working Hours</span>
                  </CardTitle>
                  <CardDescription>
                    Scheduled school shifts and availability timings
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {staff.working_shifts && staff.working_shifts.length > 0 ? (
                    <div className="space-y-2.5">
                      {staff.working_shifts.map((shift, idx) => {
                        const duration = formatShiftDuration(shift.start_time, shift.end_time)
                        return (
                          <div
                            key={`${shift.start_time}-${shift.end_time}-${idx}`}
                            className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border/80 bg-muted/20"
                          >
                            <div className="flex items-center gap-3">
                              <Badge variant="outline" className="font-semibold text-xs">
                                Shift {idx + 1}
                              </Badge>
                              <span className="text-sm font-mono font-semibold text-foreground">
                                {formatTime12h(shift.start_time)} – {formatTime12h(shift.end_time)}
                              </span>
                            </div>
                            {duration && (
                              <span className="text-xs font-semibold text-muted-foreground">
                                {duration}
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                      Standard School Hours (Not customized)
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}

          {/* Principal-Specific Onboarding Details */}
          {role === 1 && (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Building2 className="size-4 text-primary" />
                    <span>School Profile</span>
                  </CardTitle>
                  <CardDescription>
                    Institution details captured during school onboarding
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  {principal ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <InfoTile
                          icon={Building2}
                          label="School Name"
                          value={principal.school_name}
                        />
                        <InfoTile
                          icon={Hash}
                          label="Affiliation / School Code"
                          value={principal.school_code}
                          mono
                        />
                        <InfoTile
                          icon={Mail}
                          label="Official School Email"
                          value={principal.school_email || "Not provided"}
                        />
                        <InfoTile
                          icon={Phone}
                          label="Official School Phone"
                          value={principal.school_phone || "Not provided"}
                          mono
                        />
                      </div>

                      <InfoTile
                        icon={MapPin}
                        label="Campus Address"
                        value={principal.address || "Not provided"}
                      />

                      {principal.primary_color && (
                        <div className="flex items-center gap-3 p-3.5 rounded-xl border border-border/80 bg-muted/20">
                          <div className="size-9 rounded-lg bg-background border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
                            <Palette className="size-4" />
                          </div>
                          <div className="flex-1">
                            <span className="text-[11px] font-medium text-muted-foreground block">
                              Portal Theme Accent
                            </span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span
                                className="size-4 rounded border border-border inline-block"
                                style={{ backgroundColor: principal.primary_color }}
                              />
                              <span className="text-sm font-mono font-semibold text-foreground">
                                {principal.primary_color}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="p-4 rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                      School onboarding setup has not been completed yet.
                    </div>
                  )}
                </CardContent>
              </Card>

              {principal && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Layers className="size-4 text-primary" />
                      <span>School Structure</span>
                    </CardTitle>
                    <CardDescription>
                      Academic wings and classes established during onboarding
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: "Classes", val: principal.total_classes },
                        { label: "Sections", val: principal.total_sections },
                        { label: "Subjects", val: principal.total_subjects },
                        { label: "Houses", val: principal.total_houses },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="p-3 rounded-xl border border-border/80 bg-muted/20 text-center"
                        >
                          <div className="text-xl font-bold text-foreground">{stat.val}</div>
                          <div className="text-[11px] font-medium text-muted-foreground">
                            {stat.label}
                          </div>
                        </div>
                      ))}
                    </div>

                    {principal.wings && principal.wings.length > 0 && (
                      <div className="space-y-2.5">
                        {principal.wings.map((wing) => (
                          <div
                            key={wing.id}
                            className="p-4 rounded-xl border border-border/80 bg-muted/20 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-foreground">
                                {wing.name}
                              </span>
                              <Badge variant="secondary" className="text-[11px] font-semibold">
                                {wing.classes.length}{" "}
                                {wing.classes.length === 1 ? "Class" : "Classes"}
                              </Badge>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {wing.classes.map((cls) => {
                                const className = typeof cls === "string" ? cls : cls.name
                                const sections = Array.isArray(cls?.sections) ? cls.sections : []
                                const classKey = typeof cls === "string" ? cls : cls.id

                                return (
                                  <div
                                    key={classKey}
                                    className="rounded-lg border border-border bg-background px-3 py-2.5"
                                  >
                                    <div className="text-xs font-semibold text-foreground">
                                      {className}
                                    </div>
                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                      {sections.length > 0 ? sections.map((section) => (
                                        <Badge key={section} variant="outline" className="text-[10px] font-medium">
                                          Section {section}
                                        </Badge>
                                      )) : (
                                        <span className="text-[10px] text-muted-foreground">No sections</span>
                                      )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>

        {/* ─── Right Column: Password & Security ─────────────────────────── */}
        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <KeyRound className="size-4 text-primary" />
                <span>Password &amp; Security</span>
              </CardTitle>
              <CardDescription>
                Update your password for both the web portal and mobile app
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                {pwError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl border border-destructive/30 bg-destructive/10 text-destructive text-xs font-medium flex items-start gap-2"
                  >
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span>{pwError}</span>
                  </div>
                )}

                {pwSuccess && (
                  <div
                    role="status"
                    className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-start gap-2"
                  >
                    <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                    <span>{pwSuccess}</span>
                  </div>
                )}

                <PasswordInput
                  id="current-password"
                  label="Current Password"
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value)
                    if (pwError) setPwError("")
                  }}
                  visible={showCurrentPw}
                  onToggleVisible={() => setShowCurrentPw((v) => !v)}
                  autoComplete="current-password"
                />

                <PasswordInput
                  id="new-password"
                  label="New Password"
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (pwError) setPwError("")
                  }}
                  visible={showNewPw}
                  onToggleVisible={() => setShowNewPw((v) => !v)}
                  autoComplete="new-password"
                />

                <PasswordInput
                  id="confirm-password"
                  label="Confirm New Password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (pwError) setPwError("")
                  }}
                  visible={showConfirmPw}
                  onToggleVisible={() => setShowConfirmPw((v) => !v)}
                  autoComplete="new-password"
                />

                <div className="p-3 rounded-xl bg-muted/40 border border-border/70 flex items-start gap-2 text-xs text-muted-foreground">
                  <ShieldCheck
                    className={cn(
                      "size-4 shrink-0 mt-0.5",
                      newPassword.length >= 8 ? "text-emerald-500" : "text-muted-foreground"
                    )}
                  />
                  <span>
                    Password must be 8 to 72 characters long. Your existing browser and mobile
                    sessions remain signed in with the new password active immediately.
                  </span>
                </div>

                <Button
                  type="submit"
                  disabled={pwSubmitting}
                  className="w-full h-10 rounded-xl font-semibold gap-2 cursor-pointer"
                >
                  {pwSubmitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Updating Password...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="size-4" />
                      <span>Update Password</span>
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default MyProfile
