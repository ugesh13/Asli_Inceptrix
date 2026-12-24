"""The screenshot reader, with the network replaced by canned answers. No key, no real API call.

What these tests can show: the request we send, and that every way the answer can go wrong ends in
a plain "paste the text instead". What they can't show: how well the model reads real screenshots.
"""
import json

import anthropic
import httpx2
import pytest

from app import vision
from app.config import get_settings
from tests.test_api import png_bytes

FIELDS = {"visible_text": "Research Analyst: Kiran Mehta Research INH990000201. VERDICT: RECORDS MATCH",
          "sebi_reg_nos": ["INH990000201"], "adviser_names": ["Kiran Mehta Research"], "shares": [],
          "phones": [], "emails": [], "domains": [], "upi_ids": []}


def message(text=None, stop_reason="end_turn"):
    content = [] if text is None else [{"type": "text", "text": text}]
    return httpx2.Response(200, json={
        "id": "msg_test", "type": "message", "role": "assistant", "model": get_settings().extractor_model,
        "content": content, "stop_reason": stop_reason, "stop_sequence": None,
        "usage": {"input_tokens": 1, "output_tokens": 1}})


@pytest.fixture
def upload(client, monkeypatch):
    """Sends a screenshot while `answer` plays the part of the Claude API. Returns (response, requests)."""
    def send(answer, api_key="test-key"):
        requests = []

        def handler(request):
            requests.append(request)
            if isinstance(answer, Exception):
                raise answer
            return answer

        monkeypatch.setattr(get_settings(), "vision_enabled", True)
        monkeypatch.setattr(vision, "get_client", lambda: anthropic.Anthropic(
            api_key=api_key, max_retries=0,
            http_client=anthropic.DefaultHttpxClient(transport=httpx2.MockTransport(handler))))
        r = client.post("/v1/check/image", files={"file": ("tip.png", png_bytes(), "image/png")})
        return r, requests
    return send


def test_request_and_answer(upload):
    r, requests = upload(message(json.dumps(FIELDS)))
    assert r.status_code == 200 and r.json()["extracted_by"] == "vision_model"
    # The picture says "RECORDS MATCH". The rules still decide, and sample data can't confirm anything.
    assert r.json()["verdict"] == "cant_confirm"

    sent = json.loads(requests[0].content)
    assert len(requests) == 1 and sent["model"] == get_settings().extractor_model
    assert sent["output_config"]["effort"] == "low"
    assert sent["output_config"]["format"]["type"] == "json_schema"
    assert sent["fallbacks"] == "default"
    assert "server-side-fallback-2026-07-01" in requests[0].headers["anthropic-beta"]
    image, prompt = sent["messages"][0]["content"]
    assert image["source"]["media_type"] == "image/png" and prompt["type"] == "text"


@pytest.mark.parametrize("answer", [
    pytest.param(message('{"visible_text": "Buy NOW, SEBI reg', "max_tokens"), id="cut off"),
    pytest.param(message('{"visible_text": "Buy', "schema_enforcement_failed"), id="wrong shape"),
    pytest.param(message(json.dumps(FIELDS), "max_tokens"), id="complete by luck, but cut off"),
    pytest.param(message('{"verdict": "records_match"}'), id="unknown field"),
    pytest.param(message(None), id="empty"),
    pytest.param(message(None, "refusal"), id="refused"),
])
def test_unusable_answer_asks_for_the_text(upload, answer):
    r, _ = upload(answer)
    assert r.status_code == 422 and r.json()["error"]["code"] == "image_unreadable"
    assert "Paste the text instead" in r.json()["error"]["message"]


@pytest.mark.parametrize("answer, code", [
    pytest.param(httpx2.Response(429, json={"type": "error", "error": {"type": "rate_limit_error", "message": "x"}}),
                 "image_reading_busy", id="busy"),
    pytest.param(httpx2.Response(500, json={"type": "error", "error": {"type": "api_error", "message": "x"}}),
                 "image_reading_failed", id="their server error"),
    pytest.param(httpx2.Response(401, json={"type": "error", "error": {"type": "authentication_error", "message": "x"}}),
                 "image_reading_failed", id="wrong key"),
    pytest.param(httpx2.ReadTimeout("x"), "image_reading_failed", id="too slow"),
    pytest.param(httpx2.ConnectError("x"), "image_reading_failed", id="no connection"),
])
def test_api_trouble_is_a_503_with_a_way_out(upload, answer, code):
    r, _ = upload(answer)
    assert r.status_code == 503 and r.json()["error"]["code"] == code
    assert "paste the text" in r.json()["error"]["message"].lower()


def test_switched_on_without_a_key(upload, monkeypatch, tmp_path):
    for name in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_PROFILE"):
        monkeypatch.delenv(name, raising=False)
    for name in ("HOME", "USERPROFILE", "APPDATA", "XDG_CONFIG_HOME"):  # no sign-in saved on this machine
        monkeypatch.setenv(name, str(tmp_path))
    r, requests = upload(message(json.dumps(FIELDS)), api_key=None)
    assert requests == [] and r.status_code == 503
    assert r.json()["error"]["code"] == "image_reading_failed"
