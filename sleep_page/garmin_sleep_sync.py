import argparse
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path
from threading import local
from urllib.parse import quote

import garth
from garth.exc import GarthException, GarthHTTPError
from requests import RequestException

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sleep_page.config import JSON_FILE, SLEEP_OUT_DIR, SQL_FILE, SYNC_STATE_FILE
from sleep_page.garmin_sleep_parser import parse_garmin_sleep_payload
from sleep_page.garmin_sync_state import (
    load_sleep_dates,
    read_list,
    validate_date,
    write_json,
)
from sleep_page.json_sync import ingest


def plan_sync_dates(
    existing_records=(),
    state_dates=(),
    *,
    start_date=None,
    end_date=None,
    days=None,
    resync_days=3,
):
    end = date.fromisoformat(validate_date(str(end_date or date.today())))
    if resync_days < 0 or (days is not None and days < 1):
        raise ValueError("days must be positive and resync_days nonnegative")
    known = set(state_dates) | {record["date"] for record in existing_records}
    missing = set()
    if start_date is not None:
        start = date.fromisoformat(validate_date(str(start_date)))
        if start > end or days is not None:
            raise ValueError("Invalid explicit date range")
    elif days is not None or not known:
        start = end - timedelta(days=(days or 180) - 1)
    else:
        start = date.fromisoformat(max(known)) - timedelta(days=resync_days)
        missing = {(end - timedelta(days=i)).isoformat() for i in range(14)} - known
    return sorted(
        missing
        | {
            (start + timedelta(days=i)).isoformat()
            for i in range((end - start).days + 1)
        }
    )


def fetch_day(client, day, out_dir, with_hrv=True):
    path = f"/wellness-service/wellness/dailySleepData/{quote(client.username, safe='')}?nonSleepBufferMinutes=60&date={day}"
    try:
        payload = client.connectapi(path)
    except GarthHTTPError as exc:
        if exc.error.response.status_code == 404:
            return None
        raise
    record = parse_garmin_sleep_payload(payload)
    if record and record["date"] != day:
        raise ValueError(f"Expected sleep date {day}, received {record['date']}")
    if payload is not None:
        write_json(Path(out_dir) / f"{day}.json", payload)
    if record and with_hrv and record["avg_overnight_hrv"] is None:
        try:
            response = client.connectapi(f"/hrv-service/hrv/{day}")
            summary = response.get("hrvSummary") if isinstance(response, dict) else None
            if not isinstance(summary, dict):
                return record
            record["avg_overnight_hrv"] = summary.get("lastNightAvg")
            record["hrv_status"] = summary.get("status") or record["hrv_status"]
        except (GarthException, RequestException, ValueError):
            return record
    return record


def sync(
    secret_string,
    *,
    is_cn=False,
    max_workers=4,
    no_hrv=False,
    out_dir=SLEEP_OUT_DIR,
    sql_file=SQL_FILE,
    json_file=JSON_FILE,
    state_file=SYNC_STATE_FILE,
    **window,
):
    if max_workers < 1:
        raise ValueError("max_workers must be positive")
    dates = plan_sync_dates(
        read_list(json_file), load_sleep_dates(state_file), **window
    )
    worker = local()

    def fetch(day):
        if not hasattr(worker, "client"):
            client = garth.Client()
            client.loads(secret_string)
            client.configure(
                status_forcelist=(429, *range(500, 600)),
                retries=3,
                backoff_factor=1,
                **({"domain": "garmin.cn", "ssl_verify": False} if is_cn else {}),
            )
            worker.client = client
        return fetch_day(worker.client, day, out_dir, not no_hrv)

    with ThreadPoolExecutor(max_workers=max_workers) as pool:
        records = [r for r in pool.map(fetch, dates) if r is not None]
    return ingest(records, sql_file, json_file, set(dates), state_file=state_file)


def main():
    parser = argparse.ArgumentParser(description="Sync Garmin Connect sleep records")
    parser.add_argument(
        "secret_string", nargs="?", default=os.environ.get("GARMIN_SECRET_STRING")
    )
    parser.add_argument("--is-cn", action="store_true")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--days", type=int)
    group.add_argument("--start-date")
    parser.add_argument("--end-date")
    parser.add_argument("--resync-days", type=int, default=3)
    parser.add_argument("--max-workers", type=int, default=4)
    parser.add_argument("--no-hrv", action="store_true")
    args = parser.parse_args()
    if not args.secret_string:
        parser.error("Provide secret_string or set GARMIN_SECRET_STRING")
    added, updated = sync(**vars(args))
    print(f"Added {added} nights, updated {updated}")


if __name__ == "__main__":
    main()
