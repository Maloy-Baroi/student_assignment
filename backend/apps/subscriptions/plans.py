"""Central plan catalogue.

Limits are defined here once. Nothing else in the codebase hard-codes a price
or an allowance; subscriptions snapshot these values at purchase time so that
changing a plan never silently rewrites an existing customer's entitlement.
"""
from dataclasses import dataclass
from decimal import Decimal


class PlanCode:
    YEARLY = "YEARLY"
    MONTHLY = "MONTHLY"
    WORK_BASED = "WORK_BASED"

    CHOICES = [
        (YEARLY, "Yearly"),
        (MONTHLY, "Monthly"),
        (WORK_BASED, "Work-based"),
    ]


@dataclass(frozen=True)
class PlanDefinition:
    code: str
    name: str
    price: Decimal | None
    currency: str
    billing_period: str
    duration_days: int
    assignment_limit: int
    project_limit: int
    exclusive: bool
    requires_quote: bool
    summary: str
    benefits: tuple[str, ...]

    @property
    def display_price(self) -> str:
        if self.requires_quote or self.price is None:
            return "Priced on discussion"
        amount = f"{self.price:,.0f}"
        suffix = {"YEAR": "/year", "MONTH": "/month"}.get(self.billing_period, "")
        return f"${amount}{suffix}"


PLANS: dict[str, PlanDefinition] = {
    PlanCode.YEARLY: PlanDefinition(
        code=PlanCode.YEARLY,
        name="Yearly",
        price=Decimal("999.00"),
        currency="USD",
        billing_period="YEAR",
        duration_days=365,
        assignment_limit=24,
        project_limit=1,
        exclusive=False,
        requires_quote=False,
        summary="Year-round support for coursework and one major project.",
        benefits=(
            "24 assignments per year",
            "1 project or dissertation per year",
        ),
    ),
    PlanCode.MONTHLY: PlanDefinition(
        code=PlanCode.MONTHLY,
        name="Monthly",
        price=Decimal("199.00"),
        currency="USD",
        billing_period="MONTH",
        duration_days=30,
        assignment_limit=5,
        project_limit=1,
        exclusive=True,
        requires_quote=False,
        summary="Month-by-month support. Use it for assignments or one project.",
        benefits=(
            "5 assignments per month",
            "or 1 dissertation / project per month",
        ),
    ),
    PlanCode.WORK_BASED: PlanDefinition(
        code=PlanCode.WORK_BASED,
        name="Work-based",
        price=None,
        currency="USD",
        billing_period="ONE_OFF",
        duration_days=90,
        assignment_limit=1,
        project_limit=1,
        exclusive=True,
        requires_quote=True,
        summary="A single piece of work, priced after we discuss the scope.",
        benefits=(
            "1 assignment",
            "or 1 dissertation / project",
        ),
    ),
}


def get_plan(code: str) -> PlanDefinition:
    try:
        return PLANS[code]
    except KeyError as exc:  # pragma: no cover - guarded by serializer choices
        raise ValueError(f"Unknown plan code: {code}") from exc


def all_plans() -> list[PlanDefinition]:
    return [PLANS[code] for code, _ in PlanCode.CHOICES]
