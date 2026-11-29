import json
import os
import time

import pytest

from sleep_page.garmin_sleep_parser import (
    parse_garmin_sleep_payload,
    parse_sleep_export_file,
)

DAY = "2026-11-29"


def test_clock_stage_and_health_contract(monkeypatch):
    dto = {
        "id": 123,
        "calendarDate": DAY,
        "sleepTimeSeconds": 27480,
        "sleepStartTimestampGMT": 1795879440000,
        "sleepEndTimestampGMT": "2026-11-28T23:18:00Z",
        "sleepStartTimestampLocal": 1795908240000,
        "sleepEndTimestampLocal": "2026-11-29T07:18:00+08:00",
        "deepSleepSeconds": 5760,
        "lightSleepSeconds": 14820,
        "remSleepSeconds": 6900,
        "awakeSleepSeconds": 960,
        "napTimeSeconds": 1200,
        "awakeCount": 1,
        "averageSpO2Value": 96.4,
        "lowestSpO2Value": 92,
        "averageRespirationValue": 14.2,
        "lowestRespirationValue": 12,
        "highestRespirationValue": 17,
        "avgSleepStress": 14.5,
        "sleepWindowConfirmed": True,
        "sleepWindowConfirmationType": "ENHANCED_CONFIRMED_FINAL",
        "sleepScores": {
            "overall": {"value": 86, "qualifierKey": "GOOD"},
            "deepPercentage": {"value": 87},
        },
    }
    levels = [
        {
            "startGMT": f"2026-11-28T{start}:00.0",
            "endGMT": f"2026-11-28T{end}:00.0",
            "activityLevel": code,
        }
        for start, end, code in [
            ("15:42", "16:26", 0),
            ("15:24", "15:30", 1),
            ("15:30", "15:42", 1),
            ("16:26", "16:26", 2),
            ("16:27", "16:28", 3),
            ("16:29", "16:30", 3),
            ("16:30", "16:31", 8),
        ]
    ]
    data = {
        "dailySleepDTO": dto,
        "sleepLevels": levels,
        "restlessMomentsCount": 18,
        "restingHeartRate": 51,
        "avgOvernightHrv": 68,
        "hrvStatus": "BALANCED",
        "bodyBatteryChange": 64,
        "dailyNapDTOS": [{}, {}],
    }
    original = os.environ.get("TZ")
    try:
        for tz in ("America/Los_Angeles", "UTC", "Asia/Singapore"):
            monkeypatch.setenv("TZ", tz)
            time.tzset()
            row = parse_garmin_sleep_payload(data)
            assert row == {
                "date": DAY,
                "sleep_id": 123,
                "total_sleep_seconds": 27480,
                "start_time_local": "2026-11-28T23:24:00",
                "end_time_local": "2026-11-29T07:18:00",
                "start_time_gmt": "2026-11-28T15:24:00Z",
                "end_time_gmt": "2026-11-28T23:18:00Z",
                "bedtime_minutes": 1404,
                "waketime_minutes": 438,
                "stages": [[0, 18, 1], [18, 44, 0], [63, 1, 3], [65, 1, 3]],
                "deep_seconds": 5760,
                "light_seconds": 14820,
                "rem_seconds": 6900,
                "awake_seconds": 960,
                "unmeasurable_seconds": 0,
                "nap_seconds": 1200,
                "nap_count": 2,
                "awake_count": 1,
                "restless_moments_count": 18,
                "resting_hr": 51,
                "avg_overnight_hrv": 68,
                "hrv_status": "BALANCED",
                "body_battery_change": 64,
                "avg_spo2": 96.4,
                "lowest_spo2": 92,
                "avg_respiration": 14.2,
                "lowest_respiration": 12,
                "highest_respiration": 17,
                "avg_stress": 14.5,
                "window_confirmed": True,
                "confirmation_type": "ENHANCED_CONFIRMED_FINAL",
                "sleep_score": 86,
                "sleep_quality_qualifier": "GOOD",
                "score_breakdown": {
                    "total_duration": None,
                    "stress": None,
                    "awake_count": None,
                    "rem_percentage": None,
                    "restlessness": None,
                    "light_percentage": None,
                    "deep_percentage": 87,
                },
            }
    finally:
        if original is None:
            monkeypatch.delenv("TZ", raising=False)
        else:
            monkeypatch.setenv("TZ", original)
        time.tzset()


@pytest.mark.parametrize(
    "payload",
    [
        {},
        None,
        {"dailySleepDTO": None},
        *[
            {"dailySleepDTO": {"calendarDate": DAY, "id": id_, "sleepTimeSeconds": n}}
            for id_, n in [(None, 10), (1, 0), (1, -1), (1, None)]
        ],
    ],
)
def test_no_watch(payload):
    assert parse_garmin_sleep_payload(payload) is None


def test_flat_gdpr(tmp_path):
    path = tmp_path / "export.json"
    path.write_text(
        json.dumps(
            [
                {
                    "calendarDate": DAY,
                    "deepSleepSeconds": 200,
                    "lightSleepSeconds": 700,
                    "napTimeSeconds": 10,
                    "sleepScores": {"overallScore": 77, "stress": 0},
                    "sleepStartTimestampGMT": "2026-11-28T23:24:00+08:00",
                    "sleepWindowConfirmationType": "ENHANCED_CONFIRMED_FINAL",
                },
                {},
            ]
        )
    )
    (row,) = parse_sleep_export_file(path)
    assert row["total_sleep_seconds"] == 900 and row["sleep_id"] == 20261129
    assert row["start_time_gmt"] == "2026-11-28T15:24:00Z"
    assert row["window_confirmed"] and row["nap_count"] == 1
    assert row["sleep_score"] == 77 and row["score_breakdown"]["stress"] == 0
