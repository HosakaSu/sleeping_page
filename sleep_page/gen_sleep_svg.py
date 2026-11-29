import argparse
import calendar
import math
import sys
from datetime import date, timedelta
from pathlib import Path

import svgwrite
import yaml

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sleep_page.config import ASSETS_DIR, CONFIG_YAML, JSON_FILE, SQL_FILE
from sleep_page.garmin_sync_state import read_list
from sleep_page.generator.db import export_records_to_list, restore_or_init_db

BG, EMPTY, FG, MUTED = "#222222", "#444444", "#f2f2fa", "#b4b5ca"
TIERS = ["#585799", "#8379cb", "#aaa1fb", "#70d9dd"]
STAGES = ["deep", "light", "rem", "awake"]
COLORS = ["#6864bf", "#9d99ed", "#6fd2db", "#e1b987"]
TYPES = ("github", "grid", "circular", "year_summary")


def _tier(row):
    score = row.get("sleep_score")
    thresholds = (60, 75, 85)
    if score is None:
        score = row["total_sleep_seconds"] / 3600
        thresholds = (5, 6.5, 8)
    return TIERS[sum(score >= value for value in thresholds)]


def generate_svg(
    records, kind, output, *, year=None, title="Sleeping", athlete="", language="en"
):
    zh = language.startswith("zh")

    def tr(en, cn):
        return cn if zh else en

    year = year or max((int(r["date"][:4]) for r in records), default=date.today().year)
    first = date(year, 1, 1)
    days = [first + timedelta(days=i) for i in range(365 + calendar.isleap(year))]
    nights = {r["date"]: r for r in records if int(r["date"][:4]) == year}
    hours = sum(r["total_sleep_seconds"] for r in nights.values()) / 3600
    scores = [
        r["sleep_score"] for r in nights.values() if r.get("sleep_score") is not None
    ]
    streak = best = 0
    for day in days:
        streak = streak + 1 if day.isoformat() in nights else 0
        best = max(best, streak)
    height = {"github": 345, "grid": 540, "circular": 595, "year_summary": 490}[kind]
    svg = svgwrite.Drawing(size=(960, height), viewBox=f"0 0 960 {height}", debug=False)
    names = {
        "github": tr("Nightly calendar", "睡眠日历"),
        "grid": tr("Sleep architecture", "睡眠结构"),
        "circular": tr("Annual sleep rhythm", "全年睡眠节律"),
        "year_summary": tr("Monthly sleep totals", "每月睡眠时长"),
    }
    svg.set_desc(
        title=f"{title} · {names[kind]}",
        desc=f"{year} · {len(nights)} {tr('recorded nights','晚睡眠记录')}",
    )

    def box(x, y, w, h, color, radius=0):
        rect = svg.rect(insert=(x, y), size=(w, h), rx=radius, fill=color)
        svg.add(rect)
        return rect

    def label(x, y, value, size=14, color=FG, anchor="start", bold=False):
        svg.add(
            svg.text(
                str(value),
                insert=(x, y),
                font_size=size,
                fill=color,
                font_family="system-ui, sans-serif",
                text_anchor=anchor,
                font_weight=650 if bold else 400,
            )
        )

    box(0, 0, 960, height, BG, 16)
    box(28, 24, 4, 48, TIERS[-1], 2)
    label(
        46, 38, " · ".join(filter(None, [athlete, str(year), names[kind]])), 14, MUTED
    )
    label(44, 72, title, 31, bold=True)
    stats = [
        (tr("Nights", "记录晚数"), len(nights)),
        (tr("Total hours", "总时长（小时）"), f"{hours:.1f}"),
        (tr("Hours / night", "每晚平均（小时）"), f"{hours/max(len(nights),1):.1f}"),
        (
            tr("Average score", "平均评分"),
            f"{sum(scores)/len(scores):.0f}" if scores else "—" if nights else "0",
        ),
        (tr("Best streak", "最长连续晚数"), best),
    ]
    for i, (key, value) in enumerate(stats):
        x = 30 + i * 183
        label(x, 109, key, 13, MUTED)
        label(x, 137, value, 22, bold=True)
    box(30, 153, 900, 1, EMPTY)

    def stage_legend():
        for i, name in enumerate(
            [
                tr("Deep", "深睡"),
                tr("Light", "浅睡"),
                tr("REM", "快速眼动"),
                tr("Awake", "清醒"),
            ]
        ):
            x = 30 + i * 135
            box(x, height - 27, 10, 10, COLORS[i], 2)
            label(x + 17, height - 17, name, 12, MUTED)

    def stage_bar(x, y, width, thickness, row):
        values = [row.get(stage + "_seconds") or 0 for stage in STAGES]
        total = sum(values)
        box(x, y, width, thickness, EMPTY, 2)
        for value, color in zip(values, COLORS):
            if value and total:
                segment = width * value / total
                box(x, y, segment, thickness, color)
                x += segment

    if kind == "github":
        for day in days:
            week = ((day - first).days + first.weekday()) // 7
            x = 44 + week * 16.5
            if day.day == 1:
                label(
                    x,
                    179,
                    f"{day.month}月" if zh else calendar.month_abbr[day.month],
                    12,
                    MUTED,
                )
            row = nights.get(day.isoformat())
            cell = box(
                x, 190 + day.weekday() * 15, 13, 13, _tier(row) if row else EMPTY, 3
            )
            cell.set_desc(title=day.isoformat())
        label(
            30,
            323,
            tr(
                "Sleep score · duration when unscored",
                "按睡眠评分着色 · 无评分时按时长着色",
            ),
            13,
            MUTED,
        )
        label(765, 323, tr("Low", "低"), 12, MUTED, "end")
        for i, color in enumerate(TIERS):
            box(775 + 21 * i, 311, 16, 13, color, 3)
        label(864, 323, tr("High", "高"), 12, MUTED)
    elif kind == "grid":
        end = (
            date.fromisoformat(max(nights))
            if nights
            else (date.today() if year == date.today().year else days[-1])
        )
        label(30, 184, tr("Latest 28 calendar nights", "最近 28 晚"), 17, bold=True)
        for i in range(28):
            day = end - timedelta(days=27 - i)
            x, y = 30 + (i % 7) * 130, 199 + (i // 7) * 75
            row = nights.get(day.isoformat(), {})
            box(x, y, 119, 65, "#2e2e34", 6)
            label(x + 9, y + 19, day.isoformat()[5:], 12, MUTED)
            label(
                x + 9,
                y + 40,
                f"{row['total_sleep_seconds']/3600:.1f} h" if row else "—",
                16,
            )
            stage_bar(x + 9, y + 49, 101, 6, row)
        stage_legend()
    elif kind == "circular":
        cx, cy = 480, 365
        for radius in (82, 118, 154):
            svg.add(
                svg.circle(
                    center=(cx, cy), r=radius, fill="none", stroke=EMPTY, stroke_width=1
                )
            )
        for i, day in enumerate(days):
            angle = 2 * math.pi * i / len(days) - math.pi / 2
            dx, dy = math.cos(angle), math.sin(angle)
            row = nights.get(day.isoformat())
            radius = 82 + min(row["total_sleep_seconds"] / 3600, 12) * 9 if row else 85
            svg.add(
                svg.line(
                    start=(cx + 82 * dx, cy + 82 * dy),
                    end=(cx + radius * dx, cy + radius * dy),
                    stroke=_tier(row) if row else EMPTY,
                    stroke_width=2,
                )
            )
            if day.day == 1:
                label(
                    cx + 202 * dx,
                    cy + 194 * dy + 4,
                    f"{day.month}月" if zh else calendar.month_abbr[day.month],
                    12,
                    MUTED,
                    "middle",
                )
        label(cx, cy, year, 26, anchor="middle", bold=True)
        label(cx, cy + 23, names[kind], 13, MUTED, "middle")
        label(
            30,
            height - 18,
            tr("Radius · hours per night (0–12 h)", "半径 · 每晚睡眠时长（0–12 小时）"),
            13,
            MUTED,
        )
    else:
        totals = [
            {stage + "_seconds": 0 for stage in STAGES} | {"total_sleep_seconds": 0}
            for _ in range(12)
        ]
        for day, row in nights.items():
            month = totals[int(day[5:7]) - 1]
            for key in month:
                month[key] += row.get(key) or 0
        peak = max(1, max(m["total_sleep_seconds"] for m in totals))
        label(30, 184, tr("Hours asleep per month", "每月睡眠小时数"), 17, bold=True)
        for i, month in enumerate(totals):
            x = 50 + 75 * i
            seconds = month["total_sleep_seconds"]
            h = 128 * seconds / peak
            box(x, 221, 30, 131, EMPTY, 4)
            if h:
                box(x, 352 - h, 30, h, TIERS[2], 3)
            label(x + 15, 211, f"{seconds/3600:.0f}", 13, FG, "middle")
            label(
                x + 15,
                372,
                f"{i+1}月" if zh else calendar.month_abbr[i + 1],
                12,
                MUTED,
                "middle",
            )
        label(
            30, 408, tr("Annual stage distribution", "全年睡眠阶段分布"), 16, bold=True
        )
        stage_bar(30, 423, 900, 15, {k: sum(m[k] for m in totals) for k in totals[0]})
        stage_legend()
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(svg.tostring() + "\n", encoding="utf-8")


def main():
    config = yaml.safe_load(CONFIG_YAML.read_text(encoding="utf-8"))
    parser = argparse.ArgumentParser(description="Render a sleep profile SVG")
    parser.add_argument("--type", choices=TYPES, default="github")
    parser.add_argument("--from-db", action="store_true")
    parser.add_argument("--year", type=int)
    parser.add_argument("--title", default=config["title"])
    parser.add_argument("--athlete", default=config["athlete"])
    parser.add_argument("--language", default=config["locale"])
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    records = []
    if args.from_db and SQL_FILE.exists():
        engine = restore_or_init_db(SQL_FILE)
        try:
            with engine.connect() as connection:
                records = export_records_to_list(connection)
        finally:
            engine.dispose()
    if not records:
        records = read_list(JSON_FILE)
    generate_svg(
        records,
        args.type,
        args.output or ASSETS_DIR / f"{args.type}.svg",
        year=args.year,
        title=args.title,
        athlete=args.athlete,
        language=args.language,
    )


if __name__ == "__main__":
    main()
