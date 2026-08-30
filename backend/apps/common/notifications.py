"""Small notification abstraction.

One function, one delivery backend. If email is not configured the events are
logged instead. Deliberately not a notification centre.
"""
import logging

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger("apps.common")

TEMPLATES: dict[str, tuple[str, str]] = {
    "subscription_activated": (
        "Your subscription is active",
        "Your {plan} plan is active until {end_date}.",
    ),
    "request_submitted": (
        "Request {reference} received",
        "We have received '{title}'. You can track it from your dashboard.",
    ),
    "helper_assigned": (
        "A helper is working on {reference}",
        "{helper} has been assigned to '{title}'.",
    ),
    "status_changed": (
        "Request {reference} is now {status}",
        "'{title}' moved to {status}.",
    ),
    "discussion_scheduled": (
        "Discussion scheduled for {reference}",
        "Your session starts at {scheduled_at} (UTC). Join from the request page.",
    ),
    "request_completed": (
        "Request {reference} is complete",
        "'{title}' has been completed. Materials are available on the request page.",
    ),
}


def notify(event: str, recipient_email: str, **context) -> None:
    """Best-effort notification. Never raises into the request cycle."""
    if not settings.NOTIFICATIONS_ENABLED or not recipient_email:
        return

    template = TEMPLATES.get(event)
    if template is None:
        logger.warning("Unknown notification event: %s", event)
        return

    subject_template, body_template = template
    try:
        subject = subject_template.format(**context)
        body = body_template.format(**context)
        send_mail(
            subject=subject,
            message=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            fail_silently=True,
        )
        logger.info("Notification '%s' sent", event)
    except Exception:  # pragma: no cover - notification must never break a request
        logger.exception("Notification '%s' failed", event)
