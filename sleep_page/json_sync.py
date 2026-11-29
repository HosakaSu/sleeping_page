import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sleep_page.config import JSON_FILE, SLEEP_OUT_DIR, SQL_FILE
from sleep_page.garmin_sleep_parser import parse_sleep_export_file
from sleep_page.garmin_sync_state import load_sleep_dates, read_list, save_sleep_dates
from sleep_page.generator.db import (
    export_records_to_list,
    restore_or_init_db,
    upsert_sleep_records,
)
from sleep_page.merge_sleep_json import can_replace, merge_preserving_existing


def ingest(records, sql_file, json_file, refresh_dates=(), *, state_file=None):
    engine = restore_or_init_db(sql_file)
    try:
        with engine.begin() as connection:
            connection.exec_driver_sql("BEGIN IMMEDIATE")
            history = read_list(json_file)
            upsert_sleep_records(connection, history)
            current = {row["date"]: row for row in export_records_to_list(connection)}
            changes = {}
            for row in records:
                day = row["date"]
                if day not in current or can_replace(
                    current[day], row, day in refresh_dates
                ):
                    changes[day] = current[day] = row
            upsert_sleep_records(connection, changes.values())
            counts = merge_preserving_existing(
                json_file,
                history,
                refresh_dates,
                generated_records=export_records_to_list(connection),
            )
            if state_file is not None:
                save_sleep_dates(
                    state_file, load_sleep_dates(state_file) | current.keys()
                )
            return counts
    finally:
        engine.dispose()


def sync_json(out_dir=SLEEP_OUT_DIR, sql_file=SQL_FILE, json_file=JSON_FILE):
    records = (
        row
        for path in sorted(Path(out_dir).glob("*.json"))
        for row in parse_sleep_export_file(path)
    )
    return ingest(records, sql_file, json_file)


if __name__ == "__main__":
    added, updated = sync_json()
    print(f"Added {added} nights, updated {updated}")
