"""QC 排期按上海业务日判断，未附时区的值是录入的本地排期。"""

from datetime import date, datetime
from zoneinfo import ZoneInfo

QC_ZONE = ZoneInfo("Asia/Shanghai")


def qc_today(now: datetime | None = None) -> date:
    return (now.astimezone(QC_ZONE) if now else datetime.now(QC_ZONE)).date()


def qc_local_time(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=QC_ZONE)
    return value.astimezone(QC_ZONE)
