from types import SimpleNamespace

from app.services.school_order import timetable_teacher_order


def test_teacher_order_tracks_class_and_section_order():
    teachers = [{"id": name} for name in "ABCDE"]
    classes = [SimpleNamespace(id=12), SimpleNamespace(id=11)]
    sections = {
        12: [SimpleNamespace(id=12, class_teacher_id="E"), SimpleNamespace(id=13, class_teacher_id="C")],
        11: [SimpleNamespace(id=11, class_teacher_id="B"), SimpleNamespace(id=10, class_teacher_id="E")],
    }

    def order():
        ordered = sorted(teachers, key=timetable_teacher_order(
            classes, sections, {(12, "Math"): "A", (11, "Math"): "D"}
        ))
        return "".join(t["id"] for t in ordered)

    assert order() == "EACBD"
    classes.reverse()
    assert order() == "BDEAC"
