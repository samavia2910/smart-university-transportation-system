"""Behaviour shared by every API endpoint: pagination and error format."""
from django.db.models import ProtectedError
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


class StandardPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 500


def exception_handler(exc, context):
    """Deleting a record that is still in use gives a clear 409 instead of a server error."""
    if isinstance(exc, ProtectedError):
        names = sorted({str(obj._meta.verbose_name_plural) for obj in exc.protected_objects})
        return Response(
            {"detail": f"This record is still used by existing {' and '.join(names)}, "
                       "so it cannot be deleted. Remove those first or mark it inactive."},
            status=status.HTTP_409_CONFLICT,
        )
    return drf_exception_handler(exc, context)
