from django.conf import settings
from django.core.files.storage import FileSystemStorage


class PrivateFileStorage(FileSystemStorage):
    """Stores uploads outside the static/executable tree with no public base URL.

    Files are only ever reachable through an authenticated download view.
    """

    def __init__(self, *args, **kwargs) -> None:
        kwargs.setdefault("location", str(settings.PRIVATE_MEDIA_ROOT))
        kwargs.setdefault("base_url", None)
        # 0o640 => not world readable, never executable.
        kwargs.setdefault("file_permissions_mode", 0o640)
        kwargs.setdefault("directory_permissions_mode", 0o750)
        super().__init__(*args, **kwargs)

    def url(self, name):  # pragma: no cover - defensive
        raise NotImplementedError("Private files must be served through the download view.")
