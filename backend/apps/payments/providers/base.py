"""Payment provider interface.

Swapping in a real gateway means implementing these three methods. Nothing
outside this package knows which provider is in use.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from decimal import Decimal


@dataclass(frozen=True)
class CheckoutSession:
    transaction_id: str
    redirect_url: str | None = None
    instructions: str = ""
    extra: dict = field(default_factory=dict)


@dataclass(frozen=True)
class WebhookEvent:
    transaction_id: str
    succeeded: bool
    amount: Decimal | None = None
    currency: str | None = None
    raw: dict = field(default_factory=dict)


class PaymentVerificationError(Exception):
    """The webhook could not be trusted."""


class PaymentProvider(ABC):
    code: str = "base"

    @abstractmethod
    def create_checkout(self, payment) -> CheckoutSession:
        """Open a payment attempt with the gateway."""

    @abstractmethod
    def parse_webhook(self, request) -> WebhookEvent:
        """Verify the signature and return a normalised event.

        Raise PaymentVerificationError if the payload cannot be trusted.
        """

    @abstractmethod
    def fetch_status(self, transaction_id: str) -> bool:
        """Ask the gateway directly whether a transaction succeeded."""
