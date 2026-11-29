import json
from datetime import date
from unittest.mock import Mock

import pytest
from garth.exc import GarthHTTPError
from requests import HTTPError, Response

from sleep_page import garmin_sleep_sync as syncer


def test_windows():
    plan = syncer.plan_sync_dates
    assert len(plan(end_date="2026-01-01")) == 180
    assert plan(end_date="2024-03-01", days=2) == ["2024-02-29", "2024-03-01"]
    assert plan(start_date="2025-12-31", end_date="2026-01-01") == [
        "2025-12-31",
        "2026-01-01",
    ]
    assert plan(days=1) == [date.today().isoformat()]
    known = {f"2026-01-{i:02d}" for i in range(1, 20)}
    known.remove("2026-01-09")
    assert plan([{"date": "2026-01-20"}], known, end_date="2026-01-21") == [
        "2026-01-09",
        "2026-01-17",
        "2026-01-18",
        "2026-01-19",
        "2026-01-20",
        "2026-01-21",
    ]
    assert len(plan([], {"2025-12-01"}, end_date="2026-01-01")) == 35


@pytest.mark.parametrize(
    "window",
    [
        {"days": 0},
        {"resync_days": -1},
        {"start_date": "2026-01-02", "end_date": "2026-01-01"},
        {"end_date": "20260201"},
    ],
)
def test_bad_windows(window):
    with pytest.raises(ValueError):
        syncer.plan_sync_dates(**window)


def api_error(status):
    response = Response()
    response.status_code = status
    return GarthHTTPError("mock error", HTTPError(response=response))


def test_sync_with_mock_client(tmp_path, monkeypatch):
    client = Mock(username="fake")
    factory = Mock(return_value=client)
    monkeypatch.setattr(syncer.garth, "Client", factory)
    day = "2026-11-29"
    dto = {"id": 1, "calendarDate": day, "sleepTimeSeconds": 100}
    payload = {"dailySleepDTO": dto}
    client.connectapi.side_effect = [
        None,
        payload,
        {"hrvSummary": {"lastNightAvg": 45, "status": "BALANCED"}},
    ]
    params = {
        "days": 2,
        "end_date": day,
        "max_workers": 1,
        "is_cn": True,
        "out_dir": tmp_path / "raw",
        "sql_file": tmp_path / "db",
        "json_file": tmp_path / "json",
        "state_file": tmp_path / "state",
    }
    assert syncer.sync("fake", **params) == (1, 0)
    client.loads.assert_called_once_with("fake")
    config = client.configure.call_args.kwargs
    assert config["domain"] == "garmin.cn" and not config["ssl_verify"]
    assert set(config["status_forcelist"]) == {429, *range(500, 600)}
    assert config["retries"] > 0 and config["backoff_factor"] > 0
    assert client.connectapi.call_args_list[-2].args == (
        f"/wellness-service/wellness/dailySleepData/fake?nonSleepBufferMinutes=60&date={day}",
    )
    assert json.loads((params["out_dir"] / f"{day}.json").read_text()) == payload
    (row,) = json.loads(params["json_file"].read_text())
    assert (row["avg_overnight_hrv"], row["hrv_status"]) == (45, "BALANCED")
    assert json.loads(params["state_file"].read_text()) == [day]
    client.connectapi.side_effect = [
        api_error(404),
        {"dailySleepDTO": dto | {"sleepTimeSeconds": 50}},
    ]
    assert syncer.sync("fake", **params, no_hrv=True) == (0, 0)
    assert json.loads(params["json_file"].read_text()) == [row]
    client.connectapi.side_effect = [api_error(401)]
    with pytest.raises(GarthHTTPError):
        syncer.sync("fake", **params)
    assert json.loads(params["state_file"].read_text()) == [day]


@pytest.mark.parametrize("hrv", [None, api_error(404), api_error(500)])
def test_missing_optional_hrv(tmp_path, hrv):
    day = "2026-01-01"
    client = Mock(username="fake")
    client.connectapi.side_effect = [
        {"dailySleepDTO": {"id": 1, "calendarDate": day, "sleepTimeSeconds": 100}},
        hrv,
    ]
    assert syncer.fetch_day(client, day, tmp_path)["avg_overnight_hrv"] is None


def test_inline_hrv_skips_second_request(tmp_path):
    client = Mock(username="fake")
    day = "2026-02-01"
    client.connectapi.return_value = {
        "dailySleepDTO": {"id": 1, "calendarDate": day, "sleepTimeSeconds": 100},
        "avgOvernightHrv": 62,
    }
    assert syncer.fetch_day(client, day, tmp_path)["avg_overnight_hrv"] == 62
    client.connectapi.assert_called_once()


def test_rate_limit_and_server_error_recover_without_network(tmp_path, monkeypatch):
    from io import BytesIO

    from urllib3.connectionpool import HTTPSConnectionPool
    from urllib3.response import HTTPResponse
    from urllib3.util.retry import Retry

    day = "2026-02-01"
    payload = {"dailySleepDTO": {"id": 1, "calendarDate": day, "sleepTimeSeconds": 10}}
    responses = iter([429, 503, 200])
    attempts = []

    def respond(pool, conn, method, url, **kwargs):
        status = next(responses)
        attempts.append(status)
        return HTTPResponse(
            status=status,
            body=BytesIO(json.dumps(payload).encode()),
            preload_content=False,
        )

    # Exercise Garth's real requests adapter while replacing the HTTP exchange.
    client = syncer.garth.Client()
    client.sess.trust_env = False
    client._user_profile = {"userName": "fake"}
    monkeypatch.setattr(client, "loads", lambda secret: None)
    monkeypatch.setattr(
        client,
        "connectapi",
        lambda path: client.sess.get("https://example.invalid" + path).json(),
    )
    monkeypatch.setattr(syncer.garth, "Client", lambda: client)
    monkeypatch.setattr(HTTPSConnectionPool, "_make_request", respond)
    delays = []
    monkeypatch.setattr(
        Retry, "sleep", lambda retry, response: delays.append(retry.get_backoff_time())
    )
    assert syncer.sync(
        "fake",
        days=1,
        end_date=day,
        no_hrv=True,
        out_dir=tmp_path / "raw",
        sql_file=tmp_path / "db",
        json_file=tmp_path / "json",
        state_file=tmp_path / "state",
    ) == (1, 0)
    assert attempts == [429, 503, 200]
    assert len(delays) == 2 and delays[-1] > 0
