from rest_framework.permissions import BasePermission

from apps.accounts.constants import UserRole


class _RolePermission(BasePermission):
    role: str = ""

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.role == self.role)


class IsStudent(_RolePermission):
    message = "Only students can perform this action."
    role = UserRole.STUDENT


class IsHelper(_RolePermission):
    message = "Only helpers can perform this action."
    role = UserRole.HELPER


class IsAdminRole(BasePermission):
    message = "Administrator access is required."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and (user.role == UserRole.ADMIN or user.is_superuser)
        )
