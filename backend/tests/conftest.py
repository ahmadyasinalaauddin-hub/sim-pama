import os
from collections.abc import AsyncIterator, Iterator

import httpx
import pytest
import pytest_asyncio

BACKEND_URL = os.environ.get("BACKEND_URL", "http://localhost:8001").rstrip("/")


def api_url(path: str) -> str:
    """Build an absolute API URL rooted at /api."""
    normalized = path if path.startswith("/") else f"/{path}"
    if not normalized.startswith("/api"):
        normalized = f"/api{normalized}"
    return f"{BACKEND_URL}{normalized}"


@pytest.fixture(scope="session")
def client() -> Iterator[httpx.Client]:
    """Sync httpx client rooted at /api."""
    with httpx.Client(base_url=f"{BACKEND_URL}/api", timeout=15.0) as http_client:
        yield http_client


@pytest_asyncio.fixture
async def aclient() -> AsyncIterator[httpx.AsyncClient]:
    """Async httpx client rooted at /api."""
    async with httpx.AsyncClient(base_url=f"{BACKEND_URL}/api", timeout=15.0) as http_client:
        yield http_client


# Add app-specific fixtures below this line.
