# Sleeping Page

[简体中文（主指南）](README-CN.md)

[Live dashboard](https://hosakasu.github.io/sleeping_page)

Turn Garmin Connect sleep records into a bilingual static dashboard and SVGs for your GitHub profile. Sleeping Page takes its inspiration from [running_page](https://github.com/yihong0618/running_page) and models its sync workflow on [HosakaSu/running_page](https://github.com/HosakaSu/running_page). The Python sync merges nights by date into SQLite and exports the dashboard data to `src/static/sleeps.json`. Publishing the dashboard makes the included nightly records available to visitors.

| View | What you can do |
| --- | --- |
| Dashboard · `/` | Select a night to inspect its deep, light, REM and awake stages in the four-stage hypnogram. Compare bedtimes and wake times in the Circadian Window. Use **↓ PNG** on the heatmap to export the selected year and metric. |
| Stages Wall · `/stages` | Filter by year or quality, then select a night to open its details. |
| Summary · `/summary` | Review period totals, trends and sleep goals. |
| Profile SVGs | Embed a contribution-style calendar, grid, circular chart or annual summary outside the dashboard. |

## 1. Install and connect

From the repository root, use Python 3.12 and a current patch release of Node 20 or 22.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
corepack enable pnpm
COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm install --frozen-lockfile
```

If you already use `running_page`, reuse the **exact same `GARMIN_SECRET_STRING`** for the same Garmin account and region. Otherwise run the following command in a private terminal. Replace the placeholders and append `--is-cn` for Garmin China.

```sh
python sleep_page/get_garmin_secret.py '<email>' '<password>'
```

The output is a login token. To load it into a Bash session without putting its value in shell history, run `read -rs GARMIN_SECRET_STRING`, paste it, press Enter, then run `export GARMIN_SECRET_STRING`. Keep credentials out of Git.

## 2. Sync and preview

Choose one command per run. The first sync defaults to 180 days. Later runs revisit recent nights and look for gaps in the last 14 days. For Garmin China, append `--is-cn` to the chosen command.

```sh
python sleep_page/garmin_sleep_sync.py "$GARMIN_SECRET_STRING"
# Backfill the last 365 days
python sleep_page/garmin_sleep_sync.py "$GARMIN_SECRET_STRING" --days 365
# Or backfill from a specific date
python sleep_page/garmin_sleep_sync.py "$GARMIN_SECRET_STRING" --start-date 2023-01-01
```

For an offline import, extract the sleep JSON files from your Garmin GDPR export directly into `SLEEP_OUT/`, then run `python sleep_page/json_sync.py`. The importer accepts a daily object or a list of nights in each JSON file. Raw exports and the local database are Git-ignored. To publish an offline import, commit the updated `src/static/sleeps.json`.

Start the dashboard with `COREPACK_ENABLE_DOWNLOAD_PROMPT=0 pnpm dev` and open the local URL printed by Vite. An empty dataset displays sample nights when `use_demo_when_empty` is enabled.

## 3. Automate sync and publish

1. In your fork, enable Actions. Under **Settings → Secrets and variables → Actions**, add the repository secret `GARMIN_SECRET_STRING`. For Garmin China, use `GARMIN_SECRET_STRING_CN`.
2. In `.github/workflows/sleep_data_sync.yml`, choose `SYNC_TYPE` (`garmin`, `garmin_cn` or `only_json`). The runner starts with repository files, so local ignored exports are unavailable there. Set `USE_CLOUDFLARE_WARP` to `'false'` if the runner can reach Garmin directly. Set `ATHLETE` and `TITLE` for the generated SVGs.
3. Under **Settings → Pages → Build and deployment → Source**, select **GitHub Actions**. Allow the sync workflow to push data commits to the selected branch. With `BUILD_GH_PAGES: 'true'`, a successful sync rebuilds Pages from that branch.
4. Under **Actions → Sleep Data Sync → Run workflow**, select the branch. Leave the inputs blank for an incremental sync, or specify either `days` or `start_date`. For incremental sync, `resync_days` defaults to 3. Scheduled runs start on the default branch at **04:00 UTC (12:00 UTC+8)** daily.

### Other deployment options

On Vercel, import the repository with the project root as the root directory. The included configuration builds `dist/` and rewrites direct visits to `/summary` and `/stages`.

To serve the committed data with Nginx, run:

```sh
docker build -t sleep-page .
docker run --rm -p 8080:80 sleep-page
```

Open `http://localhost:8080`. To refresh data during a BuildKit build, choose one of these commands. Use `garmin_cn` for a China account. The JSON example takes one extracted sleep JSON file. The build updates the image only.

```sh
docker build --no-cache-filter data --build-arg SYNC_TYPE=garmin --secret id=garmin,env=GARMIN_SECRET_STRING -t sleep-page .
docker build --no-cache-filter data --build-arg SYNC_TYPE=only_json --secret id=sleep_json,src=SLEEP_OUT/sleep.json -t sleep-page .
```

## 4. Personalize the site

Edit `config.yml`, then rebuild. Set `athlete`, `title` and `avatar` for the profile. Set `locale` to `zh` or `en` and `theme` to `dark` or `light`. Under `goals`, set `daily_hours`, `weekly_hours`, `monthly_hours`, `yearly_hours` and `target_score`. Enter `target_bedtime` and `target_wake_time` as quoted 24-hour times, for example `'23:30'` and `'07:30'`.

## 5. Embed the SVGs

Paste these lines into your GitHub profile README. Replace `HosakaSu/sleeping_page` with your public repository. GitHub resolves `HEAD` to its default branch. The sync workflow also generates `assets/github_YYYY.svg` for the current year.

```markdown
![Sleep calendar](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/github.svg)
![Sleep grid](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/grid.svg)
![Circular sleep chart](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/circular.svg)
![Annual sleep summary](https://raw.githubusercontent.com/HosakaSu/sleeping_page/HEAD/assets/year_summary.svg)
```

## Acknowledgements

- [yihong0618/running_page](https://github.com/yihong0618/running_page) introduced the original concept of a personal sports dashboard with SVG posters.
