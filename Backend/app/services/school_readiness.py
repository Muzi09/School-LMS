"""School duties and lesson checks shared by Manage School and timetable publication."""
from collections import defaultdict
from datetime import time

from sqlalchemy.orm import selectinload

from app.models import SchoolClass, Subject, User
from app.models.section import Section
from app.models.subject import ClassSubject
from app.models.wing import Wing, WingClass
from app.services.school_order import section_display_name


class SchoolReadiness:
    def __init__(self, db, school_id, teachers):
        self.teachers = {teacher["id"]: teacher for teacher in teachers}
        self.sections = {}
        self.allocations = {}
        self.labels = {}
        self.wings = {}
        self.missing = []
        self.total = 0
        self.has_wings = db.query(Wing.id).filter_by(school_id=school_id, deleted_at=None).first() is not None
        classes = db.query(SchoolClass).filter_by(school_id=school_id, deleted_at=None).options(
            selectinload(SchoolClass.sections).joinedload(Section.class_teacher).joinedload(User.staff_profile),
            selectinload(SchoolClass.wing_classes).joinedload(WingClass.wing),
            selectinload(SchoolClass.class_subjects).joinedload(ClassSubject.subject).selectinload(Subject.child_subjects),
        ).order_by(SchoolClass.order_index, SchoolClass.name).all()
        if not classes:
            self.duty("Add a class and section in Manage School.")
        for cls in classes:
            wing = next((w.wing_id for w in cls.wing_classes if not w.deleted_at and w.wing and not w.wing.deleted_at), None)
            rows = [r for r in cls.class_subjects if not r.deleted_at and r.subject and not r.subject.deleted_at]
            shared = {r.subject_id: r for r in rows if r.section_id is None}
            by_section = defaultdict(dict)
            for row in rows:
                if row.section_id:
                    by_section[row.section_id][row.subject_id] = row
            sections = [s for s in cls.sections if not s.deleted_at]
            if not sections:
                self.duty(f"{cls.name} needs a section and class teacher.")
            for section in sections:
                sid = section.id
                label = f"{cls.name} {section_display_name(section.name)}".strip()
                self.sections[sid] = section
                self.labels[sid] = label
                self.wings[sid] = wing
                teacher = section.class_teacher
                has_class_teacher = teacher and teacher.is_active and not teacher.deleted_at and teacher.staff_profile and teacher.staff_profile.school_id == school_id
                self.duty(None if has_class_teacher else f"{label} needs an active class teacher.")
                local = by_section[sid]
                curriculum = rows if cls.same_for_all_sections else local.values()
                subjects = {r.subject_id: r.subject for r in curriculum if not r.subject.parent_id}
                for subject in subjects.values():
                    children = [s for s in subject.child_subjects
                                if not s.deleted_at and s.split_class_id == cls.id]
                    for item in children or [subject]:
                        allocation = local.get(item.id) or shared.get(item.id)
                        teacher = allocation.teacher_id if allocation else None
                        self.allocations[sid, item.id] = teacher
                        self.duty(None if self.eligible(teacher, sid) else f"{label} {item.name} needs an eligible subject teacher.")

    def duty(self, issue):
        self.total += 1
        if issue:
            self.missing.append(issue)

    def eligible(self, teacher_id, section_id):
        teacher = self.teachers.get(teacher_id)
        return teacher is not None and (not self.has_wings or self.wings[section_id] in teacher["assigned_wing_ids"])

    def summary(self):
        complete = self.total - len(self.missing)
        return dict(complete=complete, total=self.total, percent=100 * complete // self.total, issues=self.missing)

    def lesson_issues(self, entries, schedules, plan):
        issues = []
        occupied = set()
        group_members = set()
        for e in entries:
            sid = e.section_id
            label = self.labels.get(sid, "Removed section")
            period = e.period
            location = f"{label}, {e.day_of_week.title()} {period.label or period.period_number if period else 'removed period'}"
            subject = e.subject.name if e.subject else "Removed subject"
            key = (sid, e.subject_id)
            if key not in self.allocations:
                reason = "subject is no longer allocated to this section"
            elif not self.eligible(e.teacher_user_id, sid):
                reason = "needs an eligible teacher"
            elif self.allocations[key] != e.teacher_user_id:
                reason = "teacher differs from the Manage School assignment"
            else:
                shifts = self.teachers[e.teacher_user_id]["working_shifts"]
                fits = any(start <= period.start_time and period.end_time <= end for start, end in shift_times(shifts)) if period else False
                reason = "outside the teacher’s working hours" if shifts and not fits else None
            if reason:
                issues.append(f"{location} · {subject}: {reason}.")
            if e.placement_id:
                group_members.add((str(e.placement_id), str(e.option_id), str(sid)))
                if sid in self.sections and str(e.subject_id) not in (self.sections[sid].parallel_subject_ids or []):
                    issues.append(f"{location} · {subject}: parallel scheduling is disabled.")
            occupied.add((sid, e.day_of_week, str(e.period_id)))
        for placement, group in (plan or {}).get("placements", {}).items():
            for option in group["expected"]:
                for sid in option["section_ids"]:
                    if (placement, option["id"], sid) not in group_members:
                        label = next((v for k, v in self.labels.items() if str(k) == sid), "Removed section")
                        issues.append(f"{label}, {group['day'].title()}: grouped lesson is missing an expected option.")
        for sid, label in self.labels.items():
            teaching_days = set()
            for schedule in schedules.get(sid, []):
                for day in schedule["days"]:
                    for p in schedule["periods"]:
                        teaching_days.add(day)
                        if not p.get("is_break") and (p.get("period_type") or "CLASS") == "CLASS" and (sid, day, str(p["id"])) not in occupied:
                            issues.append(f"{label}, {day.title()} {p['label']}: unassigned period.")
            if not teaching_days:
                issues.append(f"{label} needs a bell schedule with periods.")
        return issues


def shift_times(shifts):
    for shift in shifts:
        try:
            yield time.fromisoformat(shift["start_time"]), time.fromisoformat(shift["end_time"])
        except (KeyError, TypeError, ValueError):
            continue
