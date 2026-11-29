from xml.etree import ElementTree as ET

import pytest

from sleep_page.gen_sleep_svg import TYPES, generate_svg

NS = "{http://www.w3.org/2000/svg}"


@pytest.mark.parametrize("kind", TYPES)
@pytest.mark.parametrize("empty", [True, False])
def test_posters(tmp_path, kind, empty):
    output = tmp_path / "assets/test.svg"
    rows = (
        []
        if empty
        else [
            {
                "date": day,
                "total_sleep_seconds": 8 * 3600,
                "deep_seconds": 3600,
                "light_seconds": 6 * 3600,
                "rem_seconds": 3600,
                "sleep_score": score,
            }
            for day, score in [
                ("2023-01-01", 50),
                ("2024-02-28", None),
                ("2024-02-29", 90),
            ]
        ]
    )
    generate_svg(rows, kind, output, year=2024, title="A & <B>", athlete="Müller")
    root = ET.parse(output).getroot()
    assert root.tag == NS + "svg"
    assert root.find(NS + "title").text.startswith("A & <B>")
    labels = [node.text for node in root.iter(NS + "text")]
    for k, v in [
        ("Nights", "2"),
        ("Total hours", "16.0"),
        ("Hours / night", "8.0"),
        ("Average score", "90"),
        ("Best streak", "2"),
    ]:
        assert labels[labels.index(k) + 1] == (
            ("0.0" if "." in v else "0") if empty else v
        )
    if kind == "github":
        cells = [r for r in root.iter(NS + "rect") if r.find(NS + "title") is not None]
        assert len(cells) == 366
        assert sum(r.attrib["fill"] != "#444444" for r in cells) == (0 if empty else 2)
    if kind == "circular":
        assert len(list(root.iter(NS + "line"))) == 366
    if kind in ("grid", "year_summary"):
        assert "Deep" in labels and "REM" in labels


def test_from_db_cli_and_json_fallback(tmp_path, monkeypatch):
    import json
    import sys

    from sleep_page import gen_sleep_svg
    from sleep_page.restore_sleep_database import restore_database_from_json

    db = tmp_path / "test.db"
    history = tmp_path / "history.json"
    svg = tmp_path / "poster.svg"
    history.write_text(
        json.dumps([{"date": "2024-06-01", "total_sleep_seconds": 3600}])
    )
    monkeypatch.setattr(gen_sleep_svg, "SQL_FILE", db)
    monkeypatch.setattr(gen_sleep_svg, "JSON_FILE", history)
    monkeypatch.setattr(
        sys,
        "argv",
        [
            "poster",
            "--from-db",
            "--year",
            "2024",
            "--language",
            "en",
            "--output",
            str(svg),
        ],
    )
    gen_sleep_svg.main()
    fallback = svg.read_text()
    assert "1 recorded nights" in fallback
    restore_database_from_json(db, history)
    history.unlink()
    gen_sleep_svg.main()
    assert svg.read_text() == fallback
