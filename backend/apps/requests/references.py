"""Reference number generation: ASS-2026-000123 / PRJ-2026-000045."""
from django.db import transaction
from django.utils import timezone

from apps.requests.constants import REFERENCE_PREFIX
from apps.requests.models import ReferenceCounter

SEQUENCE_WIDTH = 6


def generate_reference_number(request_type: str, year: int | None = None) -> str:
    """Mint the next reference for this type and year under a row lock."""
    prefix = REFERENCE_PREFIX[request_type]
    year = year or timezone.now().year

    with transaction.atomic():
        counter, _ = ReferenceCounter.objects.get_or_create(prefix=prefix, year=year)
        counter = ReferenceCounter.objects.select_for_update().get(pk=counter.pk)
        counter.last_number += 1
        counter.save(update_fields=["last_number"])
        sequence = counter.last_number

    return f"{prefix}-{year}-{sequence:0{SEQUENCE_WIDTH}d}"
