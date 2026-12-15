from app.services.published_timetable import _order_grid_teachers


def test_saved_published_grid_uses_its_class_order():
    grid = {
        "eligible_teachers": [{"id": "11"}, {"id": "12"}, {"id": "other"}],
        "wings": [{"classes": [
            {"id": "12", "sections": [{"class_teacher_id": "12", "subject_stats": []}]},
            {"id": "11", "sections": [{"class_teacher_id": None, "subject_stats": [{"teacher_id": "11"}]}]},
        ]}],
    }
    assert [teacher["id"] for teacher in _order_grid_teachers(grid)["eligible_teachers"]] == [
        "12", "11", "other",
    ]
    assert [teacher["id"] for teacher in grid["eligible_teachers"]] == ["11", "12", "other"]
    reversed_grid = _order_grid_teachers(grid, ["11", "12"])
    assert [school_class["id"] for school_class in reversed_grid["wings"][0]["classes"]] == ["11", "12"]
    assert [teacher["id"] for teacher in reversed_grid["eligible_teachers"]] == ["11", "12", "other"]
