// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest"
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MyProfile } from "./MyProfile"
import { authService } from "@/api/authService"

vi.mock("@/api/authService", () => ({
  authService: {
    getProfile: vi.fn(),
    changePassword: vi.fn(),
  },
}))

const mockUseAuth = vi.fn()
vi.mock("@/context/authState", () => ({
  useAuth: () => mockUseAuth(),
}))

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

function renderWithQuery(ui) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

describe("MyProfile", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    cleanup()
  })

  it("renders staff profile fields including wings with classes, working hours, and password change", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "staff-1",
        first_name: "Priya",
        last_name: "Sharma",
        email: "priya@school.edu",
        login_mobile: "+919876543210",
        role: 2,
        school_name: "Ideal International School",
      },
    })

    authService.getProfile.mockResolvedValue({
      id: "staff-1",
      first_name: "Priya",
      last_name: "Sharma",
      full_name: "Priya Sharma",
      designation: "Senior Mathematics Teacher",
      email: "priya@school.edu",
      login_mobile: "+919876543210",
      role: 2,
      is_active: true,
      school_setup_completed: false,
      school_name: "Ideal International School",
      staff_details: {
        staff_id: "2026STF004",
        gender: 2,
        gender_label: "Female",
        date_of_birth: "1991-08-15",
        designation: "Senior Mathematics Teacher",
        tag: "Senior Mathematics Teacher",
        is_academic: true,
        is_non_academic: true,
        role_classification: "Both Academic and Non-Academic",
        wings: [
          { id: "w1", name: "Senior Secondary Wing", classes: ["Class 11", "Class 12"] },
        ],
        working_shifts: [{ start_time: "08:00", end_time: "14:00" }],
        status: "ACTIVE",
      },
      principal_details: null,
    })

    authService.changePassword.mockResolvedValue({ message: "Password updated successfully." })

    renderWithQuery(<MyProfile />)

    expect(await screen.findByText("Senior Mathematics Teacher")).toBeInTheDocument()
    expect(screen.getByText("Priya Sharma")).toBeInTheDocument()
    expect(screen.getByText("priya@school.edu")).toBeInTheDocument()
    expect(screen.getByText("+919876543210")).toBeInTheDocument()
    expect(screen.getByText("2026STF004")).toBeInTheDocument()
    expect(screen.getByText("Female")).toBeInTheDocument()
    expect(screen.getByText("Both Academic and Non-Academic")).toBeInTheDocument()
    expect(screen.getByText("Senior Secondary Wing")).toBeInTheDocument()
    expect(screen.getByText("Class 11")).toBeInTheDocument()
    expect(screen.getByText("Class 12")).toBeInTheDocument()
    expect(screen.getByText(/08:00 AM – 02:00 PM/)).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText("Current Password"), { target: { value: "oldpassword1" } })
    fireEvent.change(screen.getByLabelText("New Password"), { target: { value: "newpassword1" } })
    fireEvent.change(screen.getByLabelText("Confirm New Password"), { target: { value: "newpassword1" } })
    fireEvent.click(screen.getByRole("button", { name: /Update Password/i }))

    await waitFor(() => {
      expect(authService.changePassword).toHaveBeenCalledWith({
        current_password: "oldpassword1",
        new_password: "newpassword1",
        confirm_password: "newpassword1",
      })
    })
  })

  it("renders principal onboarding details instead of staff-only fields", async () => {
    mockUseAuth.mockReturnValue({
      user: {
        id: "principal-1",
        first_name: "Rajesh",
        last_name: "Verma",
        email: "principal@school.edu",
        login_mobile: "+919999888877",
        role: 1,
        school_name: "Ideal International School",
      },
    })

    authService.getProfile.mockResolvedValue({
      id: "principal-1",
      first_name: "Rajesh",
      last_name: "Verma",
      full_name: "Rajesh Verma",
      designation: "Principal",
      email: "principal@school.edu",
      login_mobile: "+919999888877",
      role: 1,
      is_active: true,
      school_setup_completed: true,
      school_name: "Ideal International School",
      staff_details: null,
      principal_details: {
        school_id: "s1",
        school_name: "Ideal International School",
        school_code: "1034567",
        school_email: "office@school.edu",
        school_phone: "+917312223344",
        address: "12 MG Road, Indore, Madhya Pradesh - 452001",
        primary_color: "#312E73",
        setup_completed: true,
        wings: [{
          id: "w1",
          name: "Primary Wing",
          classes: [
            { id: "c1", name: "Class 1", sections: ["A", "B"] },
            { id: "c2", name: "Class 2", sections: ["A"] },
            "Class 3",
          ],
        }],
        total_classes: 12,
        total_sections: 24,
        total_subjects: 14,
        total_houses: 4,
      },
    })

    renderWithQuery(<MyProfile />)

    expect(await screen.findByText("1034567")).toBeInTheDocument()
    expect(screen.getByText("Rajesh Verma")).toBeInTheDocument()
    expect(screen.getByText("Principal")).toBeInTheDocument()
    expect(screen.getByText("office@school.edu")).toBeInTheDocument()
    expect(screen.getByText("12 MG Road, Indore, Madhya Pradesh - 452001")).toBeInTheDocument()
    expect(screen.getByText("Primary Wing")).toBeInTheDocument()
    expect(screen.getByText("School Structure")).toBeInTheDocument()
    expect(screen.getByText("Section B")).toBeInTheDocument()
    expect(screen.getByText("Class 3")).toBeInTheDocument()
    expect(screen.queryByText("Staff Identity & Personal Details")).not.toBeInTheDocument()
  })
})
