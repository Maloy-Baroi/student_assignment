"""Upload validation: extension, size and content signature."""
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError

ALLOWED_EXTENSIONS = {
    ".pdf", ".doc", ".docx", ".ppt", ".pptx", ".xls", ".xlsx",
    ".zip", ".png", ".jpg", ".jpeg", ".gif", ".txt", ".csv",
}

# Leading bytes we accept, mapped to the extensions they may legitimately back.
# Practical MIME sniffing without depending on libmagic.
SIGNATURES: list[tuple[bytes, set[str]]] = [
    (b"%PDF-", {".pdf"}),
    (b"PK\x03\x04", {".docx", ".pptx", ".xlsx", ".zip"}),
    (b"PK\x05\x06", {".docx", ".pptx", ".xlsx", ".zip"}),
    (b"PK\x07\x08", {".docx", ".pptx", ".xlsx", ".zip"}),
    (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", {".doc", ".ppt", ".xls"}),
    (b"\x89PNG\r\n\x1a\n", {".png"}),
    (b"\xff\xd8\xff", {".jpg", ".jpeg"}),
    (b"GIF87a", {".gif"}),
    (b"GIF89a", {".gif"}),
]

# Plain-text formats have no reliable signature; extension check is enough.
SIGNATURE_EXEMPT = {".txt", ".csv"}


def get_extension(filename: str) -> str:
    return Path(filename or "").suffix.lower()


def validate_upload(uploaded_file) -> None:
    """Raise ValidationError unless the file is an allowed type and size."""
    extension = get_extension(getattr(uploaded_file, "name", ""))

    if extension not in ALLOWED_EXTENSIONS:
        allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
        raise ValidationError(f"File type '{extension or 'unknown'}' is not allowed. Allowed: {allowed}.")

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if uploaded_file.size > max_bytes:
        raise ValidationError(f"File is larger than the {settings.MAX_UPLOAD_SIZE_MB} MB limit.")
    if uploaded_file.size == 0:
        raise ValidationError("File is empty.")

    if extension in SIGNATURE_EXEMPT:
        return

    uploaded_file.seek(0)
    header = uploaded_file.read(16)
    uploaded_file.seek(0)

    for magic, extensions in SIGNATURES:
        if header.startswith(magic):
            if extension in extensions:
                return
            raise ValidationError("File contents do not match the file extension.")

    raise ValidationError("File contents could not be recognised as an allowed type.")
