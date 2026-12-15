"""Read timetable editions using only data saved when the school published."""
from collections import defaultdict


def _order_grid_teachers(grid, ordered_class_ids=()):
    if not grid or not grid.get("eligible_teachers"):
        return grid
    class_ranks = {str(class_id): index for index, class_id in enumerate(ordered_class_ids)}
    wings = [
        {**wing, "classes": sorted(
            wing.get("classes", []),
            key=lambda school_class: class_ranks.get(str(school_class["id"]), len(class_ranks)),
        )}
        for wing in grid.get("wings", [])
    ]
    ranks = {}
    for wing in wings:
        for school_class in wing.get("classes", []):
            for section in school_class.get("sections", []):
                teacher_ids = [section.get("class_teacher_id")]
                teacher_ids.extend(stat.get("teacher_id") or (stat.get("teacher") or {}).get("id")
                                   for stat in section.get("subject_stats", []))
                for teacher_id in teacher_ids:
                    if teacher_id is not None:
                        ranks.setdefault(str(teacher_id), len(ranks))
    return {**grid, "wings": wings, "eligible_teachers": sorted(
        grid["eligible_teachers"],
        key=lambda teacher: ranks.get(str(teacher["id"]), len(ranks)),
    )}


def _legacy_dashboard(publication):
    # Early editions stored only assigned teacher slots. Recover those lessons;
    # empty periods and rooms were never recorded in this format.
    sections, schedules, lessons = {}, {}, []
    for tid, teacher in publication.get("teachers", {}).items():
        for key, slot in teacher.get("slots", {}).items():
            sid = key.rsplit("_", 1)[-1]
            day = slot["day_of_week"].split(".")[-1].upper()
            start, end = slot["start_time"], slot["end_time"]
            pid = f"{sid}/{day}/{start}/{end}"
            sections[sid] = dict(id=sid, name=slot["section_name"], class_name=slot["class_name"], setup_id=sid)
            days = schedules.setdefault(sid, {})
            days.setdefault(day, {})[pid] = dict(id=pid, start_time=start, end_time=end,
                period_number=slot["period_number"], period_type="CLASS")
            lessons.append(dict(section_id=sid, period_id=pid, day=day, subject=slot["subject_name"],
                                teacher_id=tid, teacher=teacher["teacher_name"], room=None))
    setups = [dict(id=sid, name=sections[sid]["class_name"], schedules=[
        dict(id=day, days=[day], periods=list(periods.values())) for day, periods in days.items()
    ]) for sid, days in schedules.items()]
    return dict(wings=[dict(id="legacy", name="Classes", sections=list(sections.values()))],
                setups=setups, lessons=lessons)


def published_view(publication, timetable_id, ordered_class_ids=()):
    if not publication:
        return {"published": False}
    dashboard = publication.get("dashboard") or _legacy_dashboard(publication)
    teachers = dashboard.get("teachers")
    if teachers is None:
        teachers = [dict(id=tid, name=t["teacher_name"], working_shifts=[], assigned_wing_ids=[])
                    for tid, t in publication.get("teachers", {}).items()]
    lessons = defaultdict(list)
    for lesson in dashboard["lessons"]:
        lessons[(lesson["section_id"], lesson["day"], lesson["period_id"])].append(lesson)
    setups = {s["id"]: s for s in dashboard["setups"]}
    slots = []
    for wing in dashboard["wings"]:
        for section in wing["sections"]:
            setup = setups.get(section["setup_id"], {})
            groups = setup.get("schedules") or [dict(days=setup.get("applicable_days") or [], periods=setup.get("periods") or [])]
            for group in groups:
                for day in group["days"]:
                    for period in group["periods"]:
                        assigned = lessons[(section["id"], day, period["id"])]
                        slots.append(dict(wing_id=wing["id"], section_id=section["id"],
                            section_name=" ".join(filter(None, [section["class_name"], section["name"]])),
                            day=day, period_id=period["id"], label=period.get("label") or f"P{period['period_number']}",
                            start=period["start_time"][:5], end=period["end_time"][:5],
                            kind=period.get("period_type") or ("RECESS" if period.get("is_break") else "CLASS"),
                            lessons=assigned))
    day_order = ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"]
    slots.sort(key=lambda s: (day_order.index(s["day"]), s["start"], s["section_name"]))
    return {**dashboard, "teachers": teachers, "slots": slots, "published": True,
            "active": True, "version": publication["version"], "id": timetable_id,
            "published_at": publication.get("published_at"),
            "grid": _order_grid_teachers(publication.get("grid"), ordered_class_ids)}
