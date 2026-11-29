if __package__:
    from .garmin_sync_state import read_list, validate_date, write_json
else:
    from garmin_sync_state import read_list, validate_date, write_json


def _by_date(records):
    result = {}
    for record in records:
        day = validate_date(record["date"])
        if day in result:
            raise ValueError(f"Duplicate sleep date: {day}")
        result[day] = record
    return result


def can_replace(old, new, refresh):
    confirmed = new.get("window_confirmed") is True
    duration = new.get("total_sleep_seconds") or 0
    previous = old.get("total_sleep_seconds") or 0
    return (refresh and (confirmed or duration >= previous)) or (
        old.get("window_confirmed") is False and (confirmed or duration > previous)
    )


def merge_preserving_existing(
    sleeps_json, existing_records, refresh_dates=None, *, generated_records=None
) -> tuple[int, int]:
    existing = _by_date(existing_records)
    generated = _by_date(
        read_list(sleeps_json) if generated_records is None else generated_records
    )
    missing = existing.keys() - generated.keys()
    if missing:
        raise ValueError(f"Missing historical sleep dates: {sorted(missing)}")
    updated = 0
    for day, old in existing.items():
        if can_replace(old, generated[day], day in (refresh_dates or ())):
            updated += generated[day] != old
        else:
            generated[day] = old
    write_json(sleeps_json, [generated[k] for k in sorted(generated)])
    return len(generated) - len(existing), updated
