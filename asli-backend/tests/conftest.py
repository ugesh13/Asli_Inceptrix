import hashlib
import os
import tempfile

_tmp = tempfile.mkdtemp()
os.environ.update({
    "ASLI_ENV": "test",
    "ASLI_DATABASE_PATH": os.path.join(_tmp, "test.db"),
    "ASLI_ADMIN_API_KEY_SHA256": hashlib.sha256(b"correct-admin-key").hexdigest(),
    "ASLI_CORS_ALLOW_ORIGINS": "http://localhost:5173",
    "ASLI_RATE_CHECK_PER_MIN": "1000",
    "ASLI_RATE_IMAGE_PER_MIN": "1000",
    "ASLI_RATE_RECORDS_PER_MIN": "1000",
    "ASLI_RATE_ADMIN_PER_MIN": "1000",
    "ASLI_VISION_ENABLED": "false",
})

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.main import app  # noqa: E402
from app.ratelimit import limiter  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def _reset():
    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture
def settings():
    return get_settings()
