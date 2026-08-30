from rest_framework.permissions import BasePermission

from apps.requests.models import Request, RequestFile


def can_view_request(user, request_obj: Request) -> bool:
    if user.is_admin_role:
        return True
    if user.is_student:
        return request_obj.student_id == user.id
    if user.is_helper:
        return request_obj.helper_id == user.id
    return False


def can_view_file(user, file_obj: RequestFile) -> bool:
    return can_view_request(user, file_obj.request)


class CanAccessRequest(BasePermission):
    message = "You do not have access to this request."

    def has_object_permission(self, request, view, obj) -> bool:
        target = obj.request if isinstance(obj, RequestFile) else obj
        return can_view_request(request.user, target)
