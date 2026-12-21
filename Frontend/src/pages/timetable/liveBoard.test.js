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
  it("checks the remaining period against every wing and working shift", () => {
    const { groups, availability } = liveBoard(data, day, "10:52")
    expect(groups[0].rows[0].scheduled[0].room).toBe("A2")
    expect(groups[1].rows[0].status).toBe("Break")
    // Teacher two is booked at 11:00, before the end of the first wing's lesson.
    expect(availability(groups[0].rows).flatMap(b => b.people.map(t => t.id))).toEqual(["three"])
    expect(availability(groups[1].rows)[0].people[0].id).toBe("two")
    const later = liveBoard(data, day, "11:00")
    expect(later.availability(later.groups[1].rows)).toEqual([])
  })
  it("synchronises inspection by time and checks the full selected interval", () => {
    const { groups, availability } = liveBoard(data, day, "10:52", { a:630, z:675 })
    expect(groups[1].rows[0].status).toBe("Starts at 11:00")
    expect(availability(groups[0].rows).flatMap(b => b.people.map(t => t.id))).toEqual(["three"])
  })
  it("distinguishes a vacant teaching slot, off-hours and a closed day", () => {
    expect(liveBoard({ ...data, lessons: [] }, day, "10:52").groups[0].rows[0].status).toBe("Unassigned")
    expect(liveBoard(data, day, "11:15").groups[0].rows[0].status).toBe("Finished at 11:15")
    expect(liveBoard(data, "SUNDAY", "10:52").groups).toEqual([])
  })
  it("combines extensions and matching bells with different breaks without counting shared staff twice", () => {
    const periods = [primary,period("l","11:15","11:35","Break")]
    const extended = [period("e","10:00","10:30"),{...primary,is_break:true,label:"Break"},period("m","11:15","11:35")]
    const setups = [setup("a",periods),setup("b",extended),setup("unused",[senior])]
    const {groups,availability} = liveBoard({...data,setups,lessons:[]},day,"11:20")
    expect(groups).toHaveLength(1)
    expect(groups[0].periods).toHaveLength(3)
    expect(groups[0].rows.map(r=>r.status)).toEqual(["Break","Unassigned"])
    expect(availability(groups[0].rows).flatMap(b=>b.people.map(t=>t.id))).toEqual(["two"])
  })
})
