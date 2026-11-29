// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, test, vi } from "vitest"
import { AuthContext } from "@/context/authState"
import { ThemeContext } from "@/context/themeState"
import { AppHeader } from "@/components/layout/AppHeader"
import { PrincipalLogin } from "@/pages/principal/Login"
import { SchoolLogo } from "./SchoolLogo"

vi.mock("@/components/ui/sidebar", () => ({
  SidebarTrigger: (props) => <button type="button" aria-label="Toggle sidebar" {...props} />,
}))

afterEach(cleanup)

describe("SchoolLogo and header/login placement", () => {
  test("SchoolLogo renders circular container with minimal padding and falls back on broken custom src", () => {
    render(<SchoolLogo src="https://example.com/broken-emblem.png" alt="Demo School" className="size-10" />)

    const img = screen.getByRole("img", { name: "Demo School" })
    expect(img.getAttribute("src")).toBe("https://example.com/broken-emblem.png")
    expect(img.className).toContain("size-full")
    expect(img.className).toContain("rounded-full")
    expect(img.parentElement?.className).toContain("rounded-full")
    expect(img.parentElement?.className).toContain("p-px")

    fireEvent.error(img)
    expect(img.getAttribute("src")).not.toBe("https://example.com/broken-emblem.png")
    expect(img.dataset.fallbackApplied).toBe("true")
  })

  test("PrincipalLogin renders featured tri-color halo crest and brand showcase", () => {
    render(
      <AuthContext.Provider value={{ login: vi.fn() }}>
        <MemoryRouter>
          <PrincipalLogin />
        </MemoryRouter>
      </AuthContext.Provider>
    )

    const img = screen.getByRole("img", { name: "Ideal International School Logo" })
    expect(img.parentElement?.className).toContain("rounded-full")
    expect(img.parentElement?.className).toContain("p-[2px]")
    expect(img.parentElement?.parentElement?.className).toContain("bg-gradient-to-tr")
    expect(screen.getByText("Ideal International School")).toBeDefined()
    expect(screen.getByText("Indore")).toBeDefined()
    expect(screen.getByText("Ignite")).toBeDefined()
    expect(screen.getByText("Innovate")).toBeDefined()
    expect(screen.getByText("Initiate")).toBeDefined()
    expect(screen.queryByText(/Principal & Staff Portal/i)).toBeNull()

    const emailInput = screen.getByLabelText("Email address")
    const passwordInput = screen.getByLabelText("Password")
    const signInButton = screen.getByRole("button", { name: /Sign In/i })

    expect(emailInput.getAttribute("type")).toBe("email")
    expect(passwordInput.getAttribute("type")).toBe("password")
    expect(screen.queryByRole("button", { name: "Show password" })).toBeNull()

    // Dimmed/disabled initially and no "required" warnings on blur
    expect(signInButton.disabled).toBe(true)
    expect(signInButton.className).toContain("opacity-45")
    fireEvent.blur(emailInput)
    fireEvent.blur(passwordInput)
    expect(screen.queryByText(/required/i)).toBeNull()

    // Still dimmed when only one field is filled
    fireEvent.change(emailInput, { target: { value: "principal@school.edu" } })
    expect(signInButton.disabled).toBe(true)

    fireEvent.change(passwordInput, { target: { value: "secret123" } })
    expect(signInButton.disabled).toBe(false)
    expect(signInButton.className).not.toContain("opacity-45")

    const toggleBtn = screen.getByRole("button", { name: "Show password" })
    fireEvent.click(toggleBtn)
    expect(passwordInput.getAttribute("type")).toBe("text")
    expect(screen.getByRole("button", { name: "Hide password" })).toBeDefined()
  })

  test("AppHeader renders only the theme toggle on the right without school logo or name", () => {
    render(
      <ThemeContext.Provider
        value={{ theme: "light", resolvedTheme: "light", setTheme: vi.fn(), toggleTheme: vi.fn() }}
      >
        <MemoryRouter initialEntries={["/timetable"]}>
          <AppHeader />
        </MemoryRouter>
      </ThemeContext.Provider>
    )

    expect(screen.getByRole("button", { name: "Toggle theme" })).toBeDefined()
    expect(screen.queryByRole("img")).toBeNull()
    expect(screen.queryByText("Ideal International School")).toBeNull()
  })
})
