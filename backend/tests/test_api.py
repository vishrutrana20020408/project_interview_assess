import os
from collections.abc import Generator
from uuid import UUID

os.environ.setdefault("DATABASE_URL", "postgresql+psycopg://test:test@localhost/test")
os.environ["SESSION_COOKIE_SECURE"] = "false"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import get_db
from app.main import app
from app.models import AuthSession, Base, CandidateInvitation, User
from app.security import digest_token, hash_password, verify_password

FRONTEND_ORIGIN = "http://localhost:3000"


@pytest.fixture
def clients() -> Generator[tuple[TestClient, TestClient, sessionmaker[Session]], None, None]:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    test_session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_db() -> Generator[Session, None, None]:
        with test_session() as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    with test_session() as db:
        db.add(
            User(
                full_name="Initial Admin",
                email="admin@example.com",
                password_hash=hash_password("correct horse battery staple"),
                role="admin",
            )
        )
        db.commit()

    headers = {"Origin": FRONTEND_ORIGIN}
    with TestClient(app, headers=headers) as admin_client, TestClient(
        app, headers=headers
    ) as candidate_client:
        yield admin_client, candidate_client, test_session

    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()


def sign_in_admin(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "correct horse battery staple"},
    )
    assert response.status_code == 200
    assert response.cookies.get("assessly_session")


def test_candidate_auth_assessment_submission_and_evaluation(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    admin, candidate, session_factory = clients
    sign_in_admin(admin)

    registration = candidate.post(
        "/api/auth/register",
        json={
            "full_name": "Casey Candidate",
            "email": "casey@example.com",
            "password": "a secure candidate passphrase",
            "mobile_number": "+1 555 0100",
            "primary_skill": "Product design",
            "qualification": "BDes",
        },
    )
    assert registration.status_code == 201
    candidate_id = registration.json()["id"]
    with session_factory() as db:
        stored_user = db.scalar(select(User).where(User.id == UUID(candidate_id)))
        assert stored_user is not None
        assert stored_user.password_hash.startswith("$argon2id$")
        assert verify_password(stored_user.password_hash, "a secure candidate passphrase")
        assert stored_user.password_hash != "a secure candidate passphrase"

    assert admin.get("/api/admin/candidates").status_code == 200
    assert candidate.get("/api/admin/candidates").status_code == 403
    assert candidate.get("/api/admin/assessments").status_code == 403
    created = admin.post(
        "/api/admin/assessments",
        json={
            "title": "Product thinking",
            "description": "Explain your approach and choices.",
            "technology": "Product",
            "duration_minutes": 75,
            "maximum_marks": 100,
            "passing_marks": 60,
            "questions": [
                {"prompt": "What would you prioritize first?", "max_marks": 40},
                {"prompt": "How would you measure the result?", "max_marks": 60},
            ],
        },
    )
    assert created.status_code == 201
    assessment_id = created.json()["id"]

    assignment = admin.post(
        "/api/admin/assignments",
        json={"assessment_id": assessment_id, "candidate_id": candidate_id},
    )
    assert assignment.status_code == 201
    assignment_id = assignment.json()["id"]
    assert candidate.get("/api/admin/assignments").status_code == 403
    assert len(candidate.get("/api/assessments").json()) == 1
    with session_factory() as db:
        foreign_candidate = User(
            full_name="Another Candidate",
            email="another@example.com",
            password_hash=hash_password("another candidate secure passphrase"),
            role="candidate",
        )
        db.add(foreign_candidate)
        db.flush()
        foreign_candidate_id = str(foreign_candidate.id)
        db.commit()
    foreign_assignment = admin.post(
        "/api/admin/assignments",
        json={"assessment_id": assessment_id, "candidate_id": foreign_candidate_id},
    )
    assert foreign_assignment.status_code == 201
    assert candidate.get("/api/candidate/assessments").status_code == 200
    assert len(candidate.get("/api/candidate/assessments").json()) == 1
    assert candidate.post(
        f"/api/candidate/assessments/{foreign_assignment.json()['id']}/submissions",
        json={"answers": {"0": "Trying another candidate’s assignment"}},
    ).status_code == 404
    visible_to_candidate = candidate.get("/api/candidate/assessments").json()
    assert len(visible_to_candidate) == 1
    assert visible_to_candidate[0]["assessment"]["title"] == "Product thinking"

    incomplete = candidate.post(
        f"/api/candidate/assessments/{assignment_id}/submissions",
        json={"answers": {"0": "I would start by identifying the user need."}},
    )
    assert incomplete.status_code == 422
    submitted = candidate.post(
        f"/api/candidate/assessments/{assignment_id}/submissions",
        json={
            "answers": {
                "0": "I would start by identifying the user need.",
                "1": "I would measure the impact on the intended user outcome.",
            }
        },
    )
    assert submitted.status_code == 201
    assert candidate.post(
        f"/api/candidate/assessments/{assignment_id}/submissions",
        json={"answers": {"0": "A duplicate submission"}},
    ).status_code == 409
    submissions = admin.get("/api/admin/submissions")
    assert submissions.status_code == 200
    submission_id = submissions.json()[0]["submission_id"]
    assert candidate.get("/api/admin/submissions").status_code == 403

    over_question_limit = admin.patch(
        f"/api/admin/submissions/{submission_id}/evaluation",
        json={
            "question_marks": {"0": 41, "1": 47},
            "feedback": "This exceeds the first question's maximum.",
        },
    )
    assert over_question_limit.status_code == 422
    evaluated = admin.patch(
        f"/api/admin/submissions/{submission_id}/evaluation",
        json={
            "question_marks": {"0": 35, "1": 53},
            "feedback": "Clear reasoning and a practical plan.",
        },
    )
    assert evaluated.status_code == 200
    candidate_results = candidate.get("/api/candidate/results")
    assert candidate_results.status_code == 200
    assert candidate_results.json()[0]["score"] == 88
    assert candidate_results.json()[0]["maximum_marks"] == 100
    assert candidate_results.json()[0]["percentage"] == 88.0
    assert candidate_results.json()[0]["result_status"] == "pass"
    assert candidate.get(f"/api/assignments/{assignment_id}/result").status_code == 200
    assert candidate.get(
        f"/api/assignments/{foreign_assignment.json()['id']}/result"
    ).status_code == 404
    assert candidate.get("/api/admin/results").status_code == 403
    assert admin.get("/api/admin/results").json()[0]["candidate_email"] == "casey@example.com"
    dashboard = admin.get("/api/dashboard")
    assert dashboard.status_code == 200
    assert dashboard.json()["total_candidates"] == 2
    assert dashboard.json()["total_assessments"] == 1
    assert dashboard.json()["pending_assessments"] == 1
    assert dashboard.json()["passed"] == 1


def test_candidate_invitation_is_admin_only_one_time_and_stores_only_token_digest(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    admin, candidate, session_factory = clients
    sign_in_admin(admin)
    candidate.post(
        "/api/auth/register",
        json={
            "full_name": "Existing Candidate",
            "email": "existing@example.com",
            "password": "an existing candidate passphrase",
            "primary_skill": "Java",
        },
    )

    denied = candidate.post(
        "/api/admin/invitations",
        json={"full_name": "Invited Candidate", "email": "invite@example.com", "primary_skill": "Python"},
    )
    assert denied.status_code == 403

    invitation_response = admin.post(
        "/api/admin/invitations",
        json={"full_name": "Invited Candidate", "email": "invite@example.com", "primary_skill": "Python"},
    )
    assert invitation_response.status_code == 201
    token = invitation_response.json()["activation_token"]
    with session_factory() as db:
        invitation = db.scalar(
            select(CandidateInvitation).where(
                CandidateInvitation.email == "invite@example.com"
            )
        )
        assert invitation is not None
        assert invitation.token_hash == digest_token(token)
        assert invitation.token_hash != token

    activation = candidate.post(
        "/api/auth/accept-invitation",
        json={"token": token, "password": "candidate invitation passphrase"},
    )
    assert activation.status_code == 201
    assert activation.json()["role"] == "candidate"
    replay = admin.post(
        "/api/auth/accept-invitation",
        json={"token": token, "password": "another candidate passphrase"},
    )
    assert replay.status_code == 400


def test_admin_candidate_management_search_update_and_delete(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    admin, candidate, _ = clients
    sign_in_admin(admin)
    invitation = admin.post(
        "/api/candidates",
        json={
            "full_name": "Managed Candidate",
            "email": "managed@example.com",
            "mobile_number": "+1 555 0199",
            "primary_skill": "Python",
            "qualification": "BSc",
        },
    )
    assert invitation.status_code == 201
    activation = candidate.post(
        "/api/auth/accept-invitation",
        json={
            "token": invitation.json()["activation_token"],
            "password": "managed candidate passphrase",
        },
    )
    candidate_id = activation.json()["id"]
    assert admin.get("/api/candidates?q=managed%40example.com").json()[0]["primary_skill"] == "Python"
    assert admin.get(f"/api/candidates/{candidate_id}").status_code == 200
    updated = admin.put(
        f"/api/candidates/{candidate_id}",
        json={"primary_skill": "Java", "is_active": False},
    )
    assert updated.status_code == 200
    assert updated.json()["primary_skill"] == "Java"
    assert updated.json()["is_active"] is False
    assert admin.get(f"/api/candidates/{candidate_id}").status_code == 200
    assert admin.delete(f"/api/candidates/{candidate_id}").status_code == 204
    assert admin.get(f"/api/candidates/{candidate_id}").status_code == 404


def test_mutations_reject_untrusted_origins(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    admin, _, _ = clients
    response = admin.post(
        "/api/auth/register",
        headers={"Origin": "https://untrusted.example"},
        json={
            "full_name": "Cross Site",
            "email": "cross-site@example.com",
            "password": "a cross site passphrase",
        },
    )
    assert response.status_code == 403


def test_public_registration_cannot_select_admin_role(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    _, candidate, _ = clients
    response = candidate.post(
        "/api/auth/register",
        json={
            "full_name": "Role Escalation",
            "email": "role-escalation@example.com",
            "password": "a candidate account passphrase",
            "primary_skill": "Python",
            "role": "admin",
        },
    )
    assert response.status_code == 422


def test_assessment_questions_can_be_added_before_assignment_only(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    admin, candidate, _ = clients
    sign_in_admin(admin)
    assessment = admin.post(
        "/api/assessments",
        json={
            "title": "Python fundamentals",
            "technology": "Python",
            "duration_minutes": 45,
            "maximum_marks": 10,
            "passing_marks": 5,
            "questions": [{"prompt": "What is a list?", "max_marks": 10}],
        },
    )
    assessment_id = assessment.json()["id"]
    added = admin.post(
        f"/api/assessments/{assessment_id}/questions",
        json={"questions": [{"prompt": "What is a dictionary?", "max_marks": 5}]},
    )
    assert added.status_code == 200
    assert added.json()["maximum_marks"] == 15
    assert len(added.json()["questions"]) == 2
    registration = candidate.post(
        "/api/auth/register",
        json={
            "full_name": "Assessment Candidate",
            "email": "assessment-candidate@example.com",
            "password": "assessment candidate secure passphrase",
            "primary_skill": "Python",
        },
    )
    assert registration.status_code == 201
    assert candidate.post(
        f"/api/assessments/{assessment_id}/questions",
        json={"questions": [{"prompt": "Unauthorized", "max_marks": 1}]},
    ).status_code == 403
    assignment = admin.post(
        "/api/assignments",
        json={
            "assessment_id": assessment_id,
            "candidate_id": registration.json()["id"],
        },
    )
    assert assignment.status_code == 201
    assert admin.post(
        f"/api/assessments/{assessment_id}/questions",
        json={"questions": [{"prompt": "Too late", "max_marks": 1}]},
    ).status_code == 409


def test_result_percentage_and_fail_status_use_assessment_threshold(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    admin, candidate, _ = clients
    sign_in_admin(admin)
    registration = candidate.post(
        "/api/auth/register",
        json={
            "full_name": "Failing Candidate",
            "email": "failing@example.com",
            "password": "candidate secure passphrase",
            "primary_skill": "SQL",
        },
    )
    assert registration.status_code == 201
    assessment = admin.post(
        "/api/assessments",
        json={
            "title": "SQL fundamentals",
            "technology": "SQL",
            "duration_minutes": 30,
            "maximum_marks": 10,
            "passing_marks": 6,
            "questions": [{"prompt": "Explain a join.", "max_marks": 10}],
        },
    )
    assert assessment.status_code == 201
    assignment = admin.post(
        "/api/assignments",
        json={
            "assessment_id": assessment.json()["id"],
            "candidate_id": registration.json()["id"],
        },
    )
    assert assignment.status_code == 201
    submitted = candidate.post(
        f"/api/assignments/{assignment.json()['id']}/submit",
        json={"answers": {"0": "A join combines rows from related tables."}},
    )
    assert submitted.status_code == 201
    submission = admin.get("/api/admin/submissions").json()[0]
    assert admin.post(
        f"/api/submissions/{submission['submission_id']}/evaluation",
        json={"question_marks": {"0": 5}, "feedback": "Review join types."},
    ).status_code == 200
    result = candidate.get(f"/api/assignments/{assignment.json()['id']}/result")
    assert result.status_code == 200
    assert result.json()["score"] == 5
    assert result.json()["percentage"] == 50.0
    assert result.json()["result_status"] == "fail"


def test_login_role_must_match_authenticated_account(
    clients: tuple[TestClient, TestClient, sessionmaker[Session]],
) -> None:
    admin, _, _ = clients
    mismatch = admin.post(
        "/api/auth/login",
        json={
            "email": "admin@example.com",
            "password": "correct horse battery staple",
            "role": "candidate",
        },
    )
    assert mismatch.status_code == 401
    assert "assessly_session" not in mismatch.cookies
