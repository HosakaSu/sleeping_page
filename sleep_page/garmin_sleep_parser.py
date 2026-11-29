import json
from datetime import UTC, datetime
from pathlib import Path

if __package__:
    from .garmin_sync_state import validate_date
else:
    from garmin_sync_state import validate_date


def _timestamp(value, local=False):
    if value is None:
        return None
    if isinstance(value, (float, int)):
        dt = datetime.fromtimestamp(value / 1000, UTC)
    else:
        dt = datetime.fromisoformat(value)
    if local:
        return dt.replace(tzinfo=None)
    return dt.astimezone(UTC) if dt.tzinfo else dt.replace(tzinfo=UTC)


def _stages(levels, origin):
    if origin is None:
        return []
    intervals = []
    for level in levels or []:
        try:
            start = _timestamp(level["startGMT"])
            end = _timestamp(level["endGMT"])
            code = level["activityLevel"]
            if code in (0, 1, 2, 3) and origin <= start < end:
                intervals.append((start, end, int(code)))
        except (TypeError, ValueError, KeyError, OverflowError):
            continue
    merged = []
    for start, end, code in sorted(intervals):
        if merged and merged[-1][1:] == (start, code):
            merged[-1] = (merged[-1][0], end, code)
        else:
            merged.append((start, end, code))
    result = []
    for start, end, code in merged:
        offset = int((start - origin).total_seconds() // 60)
        duration = int((end - origin).total_seconds() // 60) - offset
        if duration > 0:
            result.append([offset, duration, code])
    return result


def parse_garmin_sleep_payload(payload):
    if not isinstance(payload, dict):
        return None
    flat = "dailySleepDTO" not in payload
    dto = payload if flat else payload["dailySleepDTO"]
    if not isinstance(dto, dict) or not dto.get("calendarDate"):
        return None
    total = dto.get("sleepTimeSeconds")
    if flat and "sleepTimeSeconds" not in dto:
        total = sum(
            dto.get(k) or 0
            for k in ("deepSleepSeconds", "lightSleepSeconds", "remSleepSeconds")
        )
    if not total or total <= 0:
        return None
    day = validate_date(dto["calendarDate"])
    sleep_id = dto.get("id", int(day.replace("-", "")) if flat else None)
    if sleep_id is None:
        return None

    def field(*names):
        for name in names:
            for source in (dto, payload):
                if source.get(name) is not None:
                    return source[name]
        return None

    record = {"date": day, "sleep_id": int(sleep_id), "total_sleep_seconds": total}
    for side in ("start", "end"):
        for local in (False, True):
            zone = "Local" if local else "GMT"
            dt = _timestamp(
                field(
                    f"sleep{side.title()}Timestamp{zone}",
                    f"sleep{side.title()}Time{zone}",
                ),
                local,
            )
            record[f"{side}_time_{zone.lower()}"] = (
                dt.isoformat(timespec="seconds").replace("+00:00", "Z") if dt else None
            )
            if local:
                record["bedtime_minutes" if side == "start" else "waketime_minutes"] = (
                    dt.hour * 60 + dt.minute if dt else None
                )
            elif side == "start":
                record["stages"] = _stages(field("sleepLevels"), dt)

    for stage in ("deep", "light", "rem", "awake", "unmeasurable"):
        record[f"{stage}_seconds"] = (
            field(f"{stage}SleepSeconds", f"{stage}Seconds") or 0
        )
    record["nap_seconds"] = field("napTimeSeconds", "napSleepSeconds") or 0
    naps = field("dailyNapDTOS")
    record["nap_count"] = (
        len(naps) if naps is not None else int(record["nap_seconds"] > 0)
    )
    fields = {
        "awake_count": ("awakeCount",),
        "restless_moments_count": ("restlessMomentsCount",),
        "resting_hr": ("restingHeartRate",),
        "avg_overnight_hrv": ("avgOvernightHrv",),
        "hrv_status": ("hrvStatus",),
        "body_battery_change": ("bodyBatteryChange",),
        "avg_spo2": ("averageSpO2Value",),
        "lowest_spo2": ("lowestSpO2Value",),
        "avg_respiration": ("averageRespirationValue",),
        "lowest_respiration": ("lowestRespirationValue",),
        "highest_respiration": ("highestRespirationValue",),
        "avg_stress": ("avgSleepStress",),
        "confirmation_type": ("sleepWindowConfirmationType",),
    }
    record.update({k: field(*names) for k, names in fields.items()})
    confirmed = field("sleepWindowConfirmed", "sleepWindowConfirmation")
    record["window_confirmed"] = (
        bool(confirmed)
        if isinstance(confirmed, (bool, int))
        else "CONFIRMED" in (record["confirmation_type"] or "").split("_")
    )
    scores = field("sleepScores") or {}

    def score_value(name, fallback=None):
        metric = scores.get(name, scores.get(name + "Score", fallback))
        return metric.get("value") if isinstance(metric, dict) else metric

    overall = scores.get("overall")
    record["sleep_score"] = score_value("overall", field("sleepScore"))
    record["sleep_quality_qualifier"] = (
        overall.get("qualifierKey") if isinstance(overall, dict) else None
    ) or field("sleepQualityType")
    breakdown = {
        "total_duration": "totalDuration",
        "stress": "stress",
        "awake_count": "awakeCount",
        "rem_percentage": "remPercentage",
        "restlessness": "restlessness",
        "light_percentage": "lightPercentage",
        "deep_percentage": "deepPercentage",
    }
    record["score_breakdown"] = {
        key: score_value(source) for key, source in breakdown.items()
    }
    return record


def parse_sleep_export_file(path):
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    return [
        record
        for item in (data if isinstance(data, list) else [data])
        if (record := parse_garmin_sleep_payload(item)) is not None
    ]
