import { describe, expect, it } from "vitest"
import { liveBoard, schoolClock } from "./liveBoard"

const day = "MONDAY"
const period = (id, start_time, end_time, label = "P3") => ({ id, start_time, end_time, label, is_break: label === "Break" })
const primary = period("p", "10:30", "11:15")
const breakTime = period("b", "10:45", "11:00", "Break")
const senior = period("s", "11:00", "11:40")
const setup = (id, periods) => ({ id, schedules: [{ id: "regular", days: [day], periods }] })
const teacher = (id, wings, working_shifts = []) => ({ id, assigned_wing_ids: wings, working_shifts })
const data = {
  setups: [setup("a", [primary]), setup("b", [breakTime, senior])],
  wings: ["a", "b"].map(id => ({ id, sections: [{ id, setup_id: id }] })),
  lessons: [{ day, section_id: "a", period_id: "p", teacher_id: "one", subject: "Hindi", room: "A2" },
    { day, section_id: "b", period_id: "s", teacher_id: "two", subject: "Maths" }],
  teachers: [teacher("one", ["a"]), teacher("two", ["a", "b"]), teacher("three", ["a"]),
    teacher("four", ["a"], [{ start_time: "10:00", end_time: "10:50" }])],
}

describe("live school timetable", () => {
  it("uses the school day and minute even when the device is overseas", () => {
    expect(schoolClock(new Date("2026-11-23T05:22:00Z"))).toEqual({ day, time: "10:52" })
    expect(schoolClock(new Date("2026-11-22T19:00:00Z")).day).toBe(day)
  })
  it("shows simultaneous lessons, breaks and available shared staff", () => {
    const [a, b] = liveBoard(data, day, "10:52")
    expect(a.sections[0].scheduled[0].room).toBe("A2")
    expect(b.sections[0].status).toBe("Break")
    expect(a.local.map(t => t.id)).toEqual(["three"])
    expect(a.shared.map(t => t.id)).toEqual(["two"])
    expect(liveBoard(data, day, "11:00")[1].shared).toEqual([])
  })
  it("checks bookings across wings for the whole inspected interval", () => {
    const [a, b] = liveBoard(data, day, "10:52", { setupId: "a", period: primary })
    expect(a.shared).toEqual([])
    expect(b.sections[0].status).toBe("Different bell timing")
    expect(a.local.map(t => t.id)).toEqual(["three"])
  })
  it("distinguishes a vacant teaching slot, off-hours and a closed day", () => {
    expect(liveBoard({ ...data, lessons: [] }, day, "10:52")[0].sections[0].status).toBe("Unassigned")
    expect(liveBoard(data, day, "11:15")[0].inSession).toBe(false)
    expect(liveBoard(data, "SUNDAY", "10:52")[0].sections[0].status).toBe("No schedule")
  })
})
