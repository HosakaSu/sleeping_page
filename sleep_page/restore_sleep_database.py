import sys
from pathlib import Path

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sleep_page.config import JSON_FILE, SQL_FILE
from sleep_page.garmin_sync_state import read_list
from sleep_page.generator.db import restore_or_init_db, upsert_sleep_records


def restore_database_from_json(sql_file, json_file) -> int:
    engine = restore_or_init_db(sql_file)
    try:
        with engine.begin() as connection:
            return upsert_sleep_records(connection, read_list(json_file))
    finally:
        engine.dispose()


if __name__ == "__main__":
    print(f"Restored {restore_database_from_json(SQL_FILE, JSON_FILE)} nights")
