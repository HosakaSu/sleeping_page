import json

import pytest

from sleep_page.garmin_sync_state import load_sleep_dates, save_sleep_dates


def test_roundtrip(tmp_path):
    path = tmp_path / "sub/state.json"
    dates = {"2024-02-29", "2025-01-01"}
    assert not load_sleep_dates(path)
    assert save_sleep_dates(path, dates)
    assert json.loads(path.read_text()) == sorted(dates)
    assert load_sleep_dates(path) == dates
    assert not save_sleep_dates(path, dates)
    assert not list(path.parent.glob("*.tmp"))


@pytest.mark.parametrize(
    "bad", ["2023-02-29", "20260101", "2026-W03-1", "2026-2-01", "bad", None, 1]
)
def test_bad_dates(tmp_path, bad):
    path = tmp_path / "state.json"
    with pytest.raises(ValueError):
        save_sleep_dates(path, {bad})
    path.write_text(json.dumps([bad]))
    with pytest.raises(ValueError):
        load_sleep_dates(path)


def test_bad_state_shape(tmp_path):
    path = tmp_path / "state.json"
    path.write_text("{}")
    with pytest.raises(TypeError):
        load_sleep_dates(path)
