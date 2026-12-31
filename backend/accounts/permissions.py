from rest_framework.permissions import SAFE_METHODS, BasePermission


class HasRole(BasePermission):
    role = None

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == self.role)


class IsAdmin(HasRole):
    role = "admin"
    message = "Only transport administrators can do this."


class IsStudent(HasRole):
    role = "student"
    message = "Only students can do this."


class IsDriver(HasRole):
    role = "driver"
    message = "Only drivers can do this."


class IsAdminOrReadOnly(BasePermission):
    """Any signed-in user may read; only administrators may change data."""

    message = "Only transport administrators can change this."

    def has_permission(self, request, view):
        user = request.user
        if not (user and user.is_authenticated):
            return False
        return request.method in SAFE_METHODS or user.role == "admin"
