from functools import lru_cache

from django.conf import settings

from apps.payments.providers.base import PaymentProvider
from apps.payments.providers.mock import MockPaymentProvider

REGISTRY: dict[str, type[PaymentProvider]] = {
    MockPaymentProvider.code: MockPaymentProvider,
}


@lru_cache(maxsize=None)
def get_provider() -> PaymentProvider:
    code = settings.PAYMENT_PROVIDER
    try:
        return REGISTRY[code]()
    except KeyError as exc:
        raise RuntimeError(
            f"Payment provider '{code}' is not registered. "
            f"Available: {', '.join(sorted(REGISTRY))}."
        ) from exc


__all__ = ["get_provider", "PaymentProvider", "REGISTRY"]
