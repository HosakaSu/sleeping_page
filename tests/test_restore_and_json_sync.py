import json

import pytest

from sleep_page.generator.db import export_records_to_list, restore_or_init_db
from sleep_page.json_sync import sync_json
from sleep_page.restore_sleep_database import restore_database_from_json


def db_rows(path):
    engine = restore_or_init_db(path)
    try:
        with engine.connect() as connection:
            return export_records_to_list(connection)
    finally:
        engine.dispose()


def test_offline_ingest(tmp_path):
    db = tmp_path / "data.db"
    output = tmp_path / "sleeps.json"
    raw = tmp_path / "raw"
    raw.mkdir()
    assert restore_database_from_json(db, output) == 0
    assert sync_json(raw, db, output) == (0, 0)
    assert output.read_text() == "[]\n"
    old = {
        "date": "2024-02-28",
        "legacy": "✓",
        "window_confirmed": True,
        "total_sleep_seconds": 10,
    }
    output.write_text(json.dumps([old]))
    assert restore_database_from_json(db, output) == 1
    assert db_rows(db) == [old]
    (raw / "gdpr.json").write_text(
        json.dumps(
            [
                {"calendarDate": "2024-02-28", "sleepTimeSeconds": 90},
                {"calendarDate": "2024-02-29", "sleepTimeSeconds": 900},
            ]
        )
    )
    (raw / "daily.json").write_text(
        json.dumps(
            {
                "dailySleepDTO": {
                    "id": 6,
                    "calendarDate": "2024-03-01",
                    "sleepTimeSeconds": 700,
                }
            }
        )
    )
    assert sync_json(raw, db, output) == (2, 0)
    rows = json.loads(output.read_text())
    assert rows == db_rows(db)
    assert rows[0] == old
    assert [r["sleep_id"] for r in rows[1:]] == [20240229, 6]
    assert sync_json(raw, db, output) == (0, 0)
    (raw / "corrupt.json").write_text("{")
    with pytest.raises(json.JSONDecodeError):
        sync_json(raw, db, output)
    assert db_rows(db) == json.loads(output.read_text()) == rows
