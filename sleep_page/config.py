from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
SLEEP_OUT_DIR = ROOT_DIR / "SLEEP_OUT"
SQL_FILE = ROOT_DIR / "sleep_page/data.db"
JSON_FILE = ROOT_DIR / "src/static/sleeps.json"
SYNC_STATE_FILE = ROOT_DIR / "garmin_sleep_dates.json"
ASSETS_DIR = ROOT_DIR / "assets"
CONFIG_YAML = ROOT_DIR / "config.yml"
