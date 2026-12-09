from datetime import datetime, timezone, tzinfo


def today_iso(tz: tzinfo | None = None) -> str:
    """Return server-anchored today's date as YYYY-MM-DD (UTC by default)."""
    target_tz = tz if tz is not None else timezone.utc
    return datetime.now(target_tz).date().isoformat()
