import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.requests import services
from apps.requests.models import Request, RequestFile
from apps.subscriptions.plans import PlanCode

pytestmark = pytest.mark.django_db

PDF_BYTES = b"%PDF-1.7\n" + b"0" * 512
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"0" * 512


def pdf(name: str = "brief.pdf") -> SimpleUploadedFile:
    return SimpleUploadedFile(name, PDF_BYTES, content_type="application/pdf")


@pytest.fixture
def submitted_request(auth, student, active_subscription, request_payload):
    active_subscription(student, PlanCode.YEARLY)
    auth(student).post("/api/v1/requests/", request_payload, format="json")
    return Request.objects.get()


def test_a_student_uploads_supporting_material(auth, student, submitted_request):
    response = auth(student).post(
        f"/api/v1/requests/{submitted_request.id}/files/",
        {"file": pdf()}, format="multipart",
    )
    assert response.status_code == 201
    assert response.data["data"]["category"] == "STUDENT_MATERIAL"
    assert response.data["data"]["original_filename"] == "brief.pdf"


def test_the_stored_filename_is_generated_server_side(auth, student, submitted_request):
    auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                       {"file": pdf("../../etc/passwd.pdf")}, format="multipart")
    record = RequestFile.objects.get()
    assert "passwd" not in record.file.name
    assert ".." not in record.file.name
    assert record.file.name.startswith(f"requests/{submitted_request.id}/")


def test_a_disallowed_extension_is_refused(auth, student, submitted_request):
    bad = SimpleUploadedFile("payload.exe", b"MZ" + b"0" * 100,
                             content_type="application/octet-stream")
    response = auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                  {"file": bad}, format="multipart")
    assert response.status_code == 400
    assert RequestFile.objects.count() == 0


def test_contents_must_match_the_extension(auth, student, submitted_request):
    """An executable renamed to .pdf does not get through."""
    disguised = SimpleUploadedFile("safe.pdf", b"MZ\x90\x00" + b"0" * 200,
                                   content_type="application/pdf")
    response = auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                  {"file": disguised}, format="multipart")
    assert response.status_code == 400
    assert RequestFile.objects.count() == 0


def test_an_oversized_file_is_refused(auth, student, submitted_request, settings):
    settings.MAX_UPLOAD_SIZE_MB = 1
    oversized = SimpleUploadedFile("big.pdf", b"%PDF-1.7\n" + b"0" * (2 * 1024 * 1024),
                                   content_type="application/pdf")
    response = auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                  {"file": oversized}, format="multipart")
    assert response.status_code == 400
    assert "1 MB" in response.data["message"]


def test_an_empty_file_is_refused(auth, student, submitted_request):
    empty = SimpleUploadedFile("empty.pdf", b"", content_type="application/pdf")
    response = auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                  {"file": empty}, format="multipart")
    assert response.status_code == 400


def test_the_owner_can_download_their_file(auth, student, submitted_request):
    upload = auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                {"file": pdf()}, format="multipart")
    file_id = upload.data["data"]["id"]

    response = auth(student).get(f"/api/v1/files/{file_id}/download/")
    assert response.status_code == 200
    assert response["X-Content-Type-Options"] == "nosniff"
    assert b"".join(response.streaming_content) == PDF_BYTES


def test_another_student_cannot_download_the_file(auth, student, other_student,
                                                  submitted_request):
    upload = auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                {"file": pdf()}, format="multipart")
    file_id = upload.data["data"]["id"]

    response = auth(other_student).get(f"/api/v1/files/{file_id}/download/")
    assert response.status_code == 404


def test_an_unauthenticated_download_is_refused(api, auth, student, submitted_request):
    upload = auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                {"file": pdf()}, format="multipart")
    file_id = upload.data["data"]["id"]
    assert api.get(f"/api/v1/files/{file_id}/download/").status_code == 401


def test_the_assigned_helper_can_download_and_upload(auth, student, helper,
                                                     submitted_request):
    auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                       {"file": pdf()}, format="multipart")
    services.assign_helper(submitted_request, helper)

    student_file = RequestFile.objects.get()
    assert auth(helper).get(
        f"/api/v1/files/{student_file.id}/download/"
    ).status_code == 200

    response = auth(helper).post(
        f"/api/v1/requests/{submitted_request.id}/files/",
        {"file": pdf("worked-example.pdf"), "category": "FINAL_MATERIAL"},
        format="multipart",
    )
    assert response.status_code == 201
    assert response.data["data"]["category"] == "FINAL_MATERIAL"


def test_an_unassigned_helper_cannot_upload(auth, other_helper, helper,
                                            submitted_request):
    services.assign_helper(submitted_request, helper)
    response = auth(other_helper).post(f"/api/v1/requests/{submitted_request.id}/files/",
                                       {"file": pdf()}, format="multipart")
    assert response.status_code == 404


def test_a_student_cannot_mark_their_own_upload_as_final(auth, student,
                                                         submitted_request):
    response = auth(student).post(
        f"/api/v1/requests/{submitted_request.id}/files/",
        {"file": pdf(), "category": "FINAL_MATERIAL"}, format="multipart",
    )
    assert response.data["data"]["category"] == "STUDENT_MATERIAL"


def test_private_storage_has_no_public_url(submitted_request, auth, student):
    auth(student).post(f"/api/v1/requests/{submitted_request.id}/files/",
                       {"file": pdf()}, format="multipart")
    record = RequestFile.objects.get()
    with pytest.raises(NotImplementedError):
        record.file.storage.url(record.file.name)
