from collections import OrderedDict

from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response


class StandardPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100

    def get_paginated_response(self, data):
        """Paginated results use the same envelope as every other response."""
        return Response(
            {
                "success": True,
                "message": "",
                "data": OrderedDict(
                    [
                        ("count", self.page.paginator.count),
                        ("page", self.page.number),
                        ("page_size", self.get_page_size(self.request)),
                        ("total_pages", self.page.paginator.num_pages),
                        ("results", data),
                    ]
                ),
                "errors": {},
            }
        )
