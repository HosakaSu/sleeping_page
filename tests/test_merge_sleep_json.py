import json

import pytest

from sleep_page.merge_sleep_json import merge_preserving_existing

DAY = "2025-01-02"


@pytest.mark.parametrize(
    "refresh,old_confirmed,new_confirmed,duration,updated",
    [
        (False, True, True, 300, False),
        (False, False, True, 90, True),
        (False, False, False, 101, True),
        (False, False, False, 100, False),
        (True, True, False, 100, True),
        (True, True, False, 99, False),
        (True, True, True, 90, True),
    ],
)
def test_history_rules(
    tmp_path, refresh, old_confirmed, new_confirmed, duration, updated
):
    path = tmp_path / "sleeps.json"
    old = {
        "date": DAY,
        "total_sleep_seconds": 100,
        "window_confirmed": old_confirmed,
        "legacy": "原始",
    }
    new = {
        "date": DAY,
        "total_sleep_seconds": duration,
        "window_confirmed": new_confirmed,
    }
    extra = {"date": "2024-12-31"}
    path.write_text(json.dumps([new, extra]))
    assert merge_preserving_existing(path, [old], {DAY} if refresh else set()) == (
        1,
        int(updated),
    )
    assert json.loads(path.read_text()) == [extra, new if updated else old]


def test_missing_history_and_duplicates_fail_before_replace(tmp_path):
    path = tmp_path / "sleeps.json"
    path.write_text("[]\n")
    with pytest.raises(ValueError, match="Missing"):
        merge_preserving_existing(path, [{"date": DAY}])
    with pytest.raises(ValueError, match="Duplicate"):
        merge_preserving_existing(path, [], generated_records=[{"date": DAY}] * 2)
    assert path.read_text() == "[]\n"
