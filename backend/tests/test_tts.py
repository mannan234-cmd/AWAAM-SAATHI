from types import SimpleNamespace
import sys

import pytest
from fastapi.testclient import TestClient

from backend.app.core.security import get_current_user
from backend.app.main import app
from backend.app.routers.tts import TTSRequest, clean_text


TEST_USER = {"id": "test-user-id", "email": "test@example.com"}
client = TestClient(app)


@pytest.fixture
def authenticated_client():
    app.dependency_overrides[get_current_user] = lambda: TEST_USER
    yield client
    app.dependency_overrides.clear()


def test_clean_text_removes_markdown_formatting_and_links():
    text = """# Bill summary

    **Amount:** Rs. 12,000

    - Units: 250
    - [Official website](https://example.gov.pk)

    `Do not read markdown markers`.
    """
    cleaned = clean_text(text)

    assert "#" not in cleaned
    assert "**" not in cleaned
    assert "https://" not in cleaned
    assert "Official website" in cleaned
    assert "Rs. 12,000" in cleaned


def test_clean_text_removes_code_blocks_and_html_tags():
    cleaned = clean_text("""Before ```python
print('hello')
``` <b>After</b>""")
    assert cleaned == "Before After"


def test_tts_request_accepts_supported_language_values():
    request = TTSRequest(text="السلام علیکم", language="اردو")
    assert request.language == "اردو"


def test_tts_rejects_punjabi_when_no_punjabi_voice_is_configured(authenticated_client):
    response = authenticated_client.post(
        "/api/v1/tts/synthesize",
        json={"text": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "language": "Punjabi"},
    )
    assert response.status_code == 422
    assert "Punjabi voice" in response.json()["detail"]


def test_tts_returns_audio_stream(monkeypatch, authenticated_client):
    class FakeCommunicate:
        def __init__(self, text, voice):
            assert text == "Hello world"
            assert voice == "en-US-BrianNeural"

        async def stream(self):
            yield {"type": "audio", "data": b"fake-mp3-audio"}

    monkeypatch.setitem(
        sys.modules,
        "edge_tts",
        SimpleNamespace(Communicate=FakeCommunicate),
    )

    response = authenticated_client.post(
        "/api/v1/tts/synthesize",
        json={"text": "# Hello world", "language": "English"},
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/mpeg"
    assert response.content == b"fake-mp3-audio"
