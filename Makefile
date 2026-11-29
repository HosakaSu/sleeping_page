PY = .venv/bin/python
ARGS ?=
.PHONY: install sync sync-cn json-sync svg test lint format
install:
	uv venv --allow-existing .venv
	uv pip install -r requirements-dev.txt
sync:
	$(PY) sleep_page/garmin_sleep_sync.py $(ARGS)
sync-cn:
	$(PY) sleep_page/garmin_sleep_sync.py --is-cn $(ARGS)
json-sync:
	$(PY) sleep_page/json_sync.py
svg:
	set -e; for kind in github grid circular year_summary; do $(PY) sleep_page/gen_sleep_svg.py --type $$kind $(ARGS); done
test:
	.venv/bin/pytest -q
lint:
	.venv/bin/ruff check .
	.venv/bin/black --check .
format:
	.venv/bin/black .
