import json
import os
from datetime import date
from pathlib import Path
from tempfile import NamedTemporaryFile


def validate_date(value):
    if not isinstance(value, str) or date.fromisoformat(value).isoformat() != value:
        raise ValueError(f"Invalid calendar date: {value!r}")
    return value


def read_list(path):
    path = Path(path)
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        raise TypeError(f"Expected a JSON list in {path}")
    return data


def write_json(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(
        mode="w",
        encoding="utf-8",
        dir=path.parent,
        prefix=path.name + ".",
        suffix=".tmp",
        delete=False,
    ) as stream:
        try:
            json.dump(data, stream, ensure_ascii=False, indent=2, allow_nan=False)
            stream.write("\n")
            stream.close()
            os.replace(stream.name, path)
        finally:
            Path(stream.name).unlink(missing_ok=True)


def load_sleep_dates(path) -> set[str]:
    return {validate_date(day) for day in read_list(path)}


def save_sleep_dates(path, dates: set[str]) -> bool:
    dates = {validate_date(day) for day in dates}
    if Path(path).exists() and load_sleep_dates(path) == dates:
        return False
    write_json(path, sorted(dates))
    return True
