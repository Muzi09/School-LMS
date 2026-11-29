import { useState } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { useFormik } from "formik"
import {
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  MapPin,
  Sun,
  Moon,
} from "lucide-react"
import { useAuth } from "@/context/authState"
import { useTheme } from "@/context/themeState"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { generalValidationSchema } from "@/validations"
import { SchoolLogo } from "@/components/common/SchoolLogo"

function FloatingAuthField({
  id,
  name,
  type,
  label,
  value,
  onChange,
  onBlur,
  error = null,
  autoComplete = undefined,
  trailingAction = null,
}) {
  const [isFocused, setIsFocused] = useState(false)
  const isFloating = isFocused || Boolean(value)
  const hasTrailing = Boolean(trailingAction) || Boolean(error)

  return (
    <div>
      <div
        className={cn(
          "relative h-14 rounded-xl border bg-background transition-all duration-150",
          error
            ? "border-destructive ring-3 ring-destructive/15"
            : isFocused
              ? "border-primary ring-3 ring-primary/15"
              : "border-border hover:border-muted-foreground/50"
        )}
      >
        <label
          htmlFor={id}
          className={cn(
            "pointer-events-none absolute left-4 select-none transition-all duration-150",
            isFloating
              ? "top-2 translate-y-0 text-[11px] font-medium"
              : "top-1/2 -translate-y-1/2 text-[15px]",
            error
              ? "text-destructive"
              : isFocused
                ? "text-primary"
                : "text-muted-foreground"
          )}
        >
          {label}
        </label>

        <Input
          id={id}
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          onFocus={() => setIsFocused(true)}
          onBlur={(e) => {
            setIsFocused(false)
            onBlur(e)
          }}
          aria-invalid={Boolean(error) || undefined}
          autoComplete={autoComplete}
          className={cn(
            "fb-autofill-clean h-full rounded-xl border-0 bg-transparent px-4 pt-5 pb-1.5 text-[15px] md:text-[15px] text-foreground shadow-none focus-visible:border-transparent focus-visible:ring-0",
            hasTrailing && "pr-12",
            error && trailingAction && "pr-19"
          )}
        />

        {hasTrailing && (
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {error && (
              <AlertCircle
                aria-hidden="true"
                className="size-4.5 text-destructive shrink-0 pointer-events-none mr-0.5"
              />
            )}
            {trailingAction}
          </div>
        )}
      </div>

      {error && (
        <p className="text-[12px] font-medium text-destructive mt-1.5 leading-tight px-1">
          {error}
        </p>
      )}
    </div>
  )
}

export function PrincipalLogin() {
  const { login } = useAuth()
  const { resolvedTheme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSuccessfulAuth = (res) => {
    if (res.user.role === 1 && !res.user.school_setup_completed) {
      navigate("/principal/setup-school", { replace: true })
    } else if (res.user.role === 0) {
      navigate("/admin/dashboard", { replace: true })
    } else {
      const from = location.state?.from?.pathname || "/timetable?perspective=live-dashboard"
      navigate(from, { replace: true })
    }
  }

  const formik = useFormik({
    initialValues: { email: "", password: "" },
    validationSchema: generalValidationSchema,
    onSubmit: async (values) => {
      setServerError(null)
      setIsSubmitting(true)
      const emailClean = values.email.trim()
      const passwordSecret = values.password.trim()

      try {
        handleSuccessfulAuth(await login(emailClean, passwordSecret))
      } catch (err) {
        setServerError(err.message || "Invalid email or password.")
      } finally {
        setIsSubmitting(false)
      }
    },
  })

  const hasBothCredentials =
    formik.values.email.trim().length > 0 && formik.values.password.trim().length > 0
  const isSubmitDisabled = !hasBothCredentials || isSubmitting
  const emailError =
    formik.touched.email && formik.values.email.trim().length > 0 ? formik.errors.email : null
  const passwordError = null

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-background relative overflow-hidden">
      {/* Brand-Tinted Ambient Background */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-32 size-[480px] rounded-full bg-[#312e73]/18 dark:bg-[#312e73]/35 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 size-[420px] rounded-full bg-[#ea520f]/12 dark:bg-[#ea520f]/15 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[520px] rounded-full bg-[#bad701]/10 dark:bg-[#bad701]/8 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.035] dark:opacity-[0.05] text-foreground"
          style={{
            backgroundImage: "radial-gradient(circle, currentColor 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
      </div>

      <div className="relative w-full max-w-4xl rounded-3xl border border-border/80 bg-card/95 backdrop-blur-md shadow-2xl shadow-[#312e73]/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12 animate-in fade-in-0 zoom-in-95 duration-200">
        {/* Brand Showcase Panel */}
        <div className="lg:col-span-5 relative flex flex-col items-center justify-center text-center px-6 py-8 sm:p-10 bg-gradient-to-br from-[#1d1a4b] via-[#312e73] to-[#242058] text-white overflow-hidden">
          {/* Decorative Crest Rings & Glows */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute -top-16 -right-16 size-56 rounded-full bg-[#bad701]/15 blur-2xl" />
            <div className="absolute -bottom-16 -left-16 size-56 rounded-full bg-[#ea520f]/18 blur-2xl" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-64 rounded-full border border-white/10" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-84 rounded-full border border-white/[0.06]" />
          </div>

          <div className="relative z-10 flex flex-col items-center">
            <SchoolLogo
              alt="Ideal International School Logo"
              variant="featured"
              className="size-28 sm:size-32 mb-5 transition-transform duration-300 hover:scale-105"
            />
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-snug">
              Ideal International School
            </h1>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 ring-1 ring-white/15 backdrop-blur-xs">
              <MapPin className="size-3.5 text-[#bad701]" />
              <span>Indore</span>
            </div>

            <div className="mt-6 pt-5 border-t border-white/15 flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">
              <span className="size-1.5 rounded-full bg-[#818cf8]" />
              <span>Ignite</span>
              <span className="size-1.5 rounded-full bg-[#bad701]" />
              <span>Innovate</span>
              <span className="size-1.5 rounded-full bg-[#ea520f]" />
              <span>Initiate</span>
            </div>
          </div>
        </div>

        {/* Sign-In Form Panel */}
        <div className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between mb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
                Principal &amp; Staff Portal
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-foreground mt-2.5">
                Welcome back
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                Sign in with your school credentials to continue
              </p>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="size-9 p-0 rounded-xl text-muted-foreground hover:text-foreground self-start cursor-pointer"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="size-4 text-amber-400" />
              ) : (
                <Moon className="size-4 text-slate-700" />
              )}
            </Button>
          </div>

          {/* Server Error Alert */}
          {serverError && (
            <div className="mb-6 p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-start gap-2.5">
              <AlertCircle className="size-4.5 shrink-0 mt-0.5" />
              <span className="leading-tight">{serverError}</span>
            </div>
          )}

          <form onSubmit={formik.handleSubmit} className="space-y-3.5">
            <FloatingAuthField
              id="login-email"
              name="email"
              type="email"
              label="Email address"
              value={formik.values.email}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={emailError}
              autoComplete="email"
            />

            <FloatingAuthField
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              label="Password"
              value={formik.values.password}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={passwordError}
              autoComplete="current-password"
              trailingAction={
                formik.values.password.length > 0 ? (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    title={showPassword ? "Hide password" : "Show password"}
                    className="size-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                  </button>
                ) : null
              }
            />

            <Button
              type="submit"
              disabled={isSubmitDisabled}
              isDisabled={isSubmitDisabled}
              className={cn(
                "w-full h-11 text-sm font-semibold rounded-xl bg-gradient-to-r from-[#312e73] to-[#433fa0] text-white transition-all mt-2",
                isSubmitDisabled
                  ? "opacity-45 shadow-none cursor-not-allowed"
                  : "hover:from-[#26235c] hover:to-[#373389] shadow-lg shadow-[#312e73]/25 cursor-pointer"
              )}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Signing in...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Sign In <ArrowRight className="size-4" />
                </span>
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}

// Backward compatibility alias
export const SchoolLogin = PrincipalLogin
export default PrincipalLogin
