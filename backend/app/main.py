from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError
from fastapi import APIRouter, FastAPI, HTTPException, Query, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.dependencies import AdminUser, CandidateUser, CurrentUser, DbSession
from app.models import (
    Assessment,
    AssessmentAssignment,
    AuthSession,
    CandidateInvitation,
    Submission,
    User,
)
from app.schemas import (
    AdminAssignmentOut,
    AdminDashboardOut,
    AssessmentCreate,
    AssessmentQuestionsCreate,
    AssessmentQuestionOut,
    AssessmentOut,
    AssignmentCreate,
    AssignmentOut,
    CandidateAssessmentOut,
    CandidateRegistration,
    CandidateUpdate,
    DashboardRecentAssessment,
    EvaluationUpdate,
    InvitationAccept,
    InvitationCreate,
    InvitationCreated,
    LoginRequest,
    ResultOut,
    SubmissionCreate,
    SubmissionForEvaluation,
    UserOut,
)
from app.security import (
    digest_token,
    hash_password,
    new_session_token,
    session_expiry,
    verify_password,
)

settings = get_settings()

app = FastAPI(title="Assessly API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


@app.middleware("http")
async def protect_api_requests(request: Request, call_next):
    if request.url.path.startswith("/api/"):
        if request.method in {"POST", "PATCH", "PUT", "DELETE"}:
            if request.headers.get("origin") != settings.frontend_origin:
                return JSONResponse(
                    status_code=status.HTTP_403_FORBIDDEN,
                    content={"detail": "Request origin is not allowed"},
                )
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response
    return await call_next(request)


api = APIRouter()


def create_auth_session(db: Session, user: User, response: Response) -> None:
    raw_token = new_session_token()
    expires_at = session_expiry(settings.session_ttl_hours)
    db.add(
        AuthSession(
            token_hash=digest_token(raw_token),
            user_id=user.id,
            expires_at=expires_at,
        )
    )
    db.commit()
    response.set_cookie(
        key="assessly_session",
        value=raw_token,
        max_age=settings.session_ttl_hours * 60 * 60,
        httponly=True,
        secure=settings.session_cookie_secure,
        samesite="lax",
        path="/",
    )


def user_is_candidate(db: Session, candidate_id: UUID) -> User | None:
    candidate = db.get(User, candidate_id)
    if candidate is None or candidate.role != "candidate" or not candidate.is_active:
        return None
    return candidate


def candidate_record(db: Session, candidate_id: UUID) -> User | None:
    candidate = db.get(User, candidate_id)
    if candidate is None or candidate.role != "candidate":
        return None
    return candidate


def validated_assignment_status(
    value: str,
) -> Literal["assigned", "submitted", "evaluated"]:
    if value == "assigned":
        return "assigned"
    if value == "submitted":
        return "submitted"
    if value == "evaluated":
        return "evaluated"
    raise ValueError(f"Unknown assessment assignment status: {value}")


@api.post("/auth/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register_candidate(
    payload: CandidateRegistration,
    response: Response,
    db: DbSession,
) -> User:
    email = str(payload.email).lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    user = User(
        full_name=payload.full_name,
        email=email,
        password_hash=hash_password(payload.password),
        role="candidate",
        mobile_number=payload.mobile_number,
        primary_skill=payload.primary_skill,
        qualification=payload.qualification,
    )
    db.add(user)
    try:
        db.flush()
        create_auth_session(db, user, response)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists") from error
    return user


@api.post("/auth/login", response_model=UserOut)
def login(payload: LoginRequest, response: Response, db: DbSession) -> User:
    email = str(payload.email).lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not user.is_active or not verify_password(
        user.password_hash, payload.password
    ) or (payload.role is not None and payload.role != user.role):
        raise HTTPException(status_code=401, detail="Email or password is incorrect")

    if password_hash_needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
    create_auth_session(db, user, response)
    return user


@api.post("/auth/accept-invitation", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def accept_invitation(
    payload: InvitationAccept,
    response: Response,
    db: DbSession,
) -> User:
    invitation = db.scalar(
        select(CandidateInvitation).where(
            CandidateInvitation.token_hash == digest_token(payload.token)
        )
    )
    now = datetime.now(timezone.utc)
    if (
        invitation is None
        or invitation.used_at is not None
        or invitation.expires_at.replace(tzinfo=timezone.utc) <= now
    ):
        raise HTTPException(status_code=400, detail="Invitation is invalid or expired")
    if db.scalar(select(User.id).where(User.email == invitation.email)):
        invitation.used_at = now
        db.commit()
        raise HTTPException(status_code=409, detail="An account with this email already exists")

    user = User(
        full_name=invitation.full_name,
        email=invitation.email,
        password_hash=hash_password(payload.password),
        role="candidate",
        mobile_number=invitation.mobile_number,
        primary_skill=invitation.primary_skill,
        qualification=invitation.qualification,
    )
    invitation.used_at = now
    db.add(user)
    try:
        db.flush()
        create_auth_session(db, user, response)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="Candidate account could not be created") from error
    return user


@api.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: DbSession) -> Response:
    token = request.cookies.get("assessly_session")
    if token:
        auth_session = db.scalar(
            select(AuthSession).where(AuthSession.token_hash == digest_token(token))
        )
        if auth_session:
            db.delete(auth_session)
            db.commit()
    response.delete_cookie(
        key="assessly_session",
        path="/",
        secure=settings.session_cookie_secure,
        httponly=True,
        samesite="lax",
    )
    return response


@api.get("/auth/me", response_model=UserOut)
def get_current_user(user: CurrentUser) -> User:
    return user


@api.get("/candidates", response_model=list[UserOut])
@api.get("/admin/candidates", response_model=list[UserOut])
def list_candidates(
    admin: AdminUser,
    db: DbSession,
    q: str | None = Query(default=None, max_length=160),
) -> list[User]:
    statement = select(User).where(User.role == "candidate")
    if q and q.strip():
        search = f"%{q.strip()}%"
        statement = statement.where(
            or_(User.full_name.ilike(search), User.email.ilike(search))
        )
    return list(db.scalars(statement.order_by(User.created_at.desc())))


@api.get("/candidates/{candidate_id}", response_model=UserOut)
@api.get("/admin/candidates/{candidate_id}", response_model=UserOut)
def get_candidate(candidate_id: UUID, admin: AdminUser, db: DbSession) -> User:
    candidate = candidate_record(db, candidate_id)
    if candidate is None:
        raise HTTPException(status_code=404, detail="Candidate not found")
    return candidate


@api.put("/candidates/{candidate_id}", response_model=UserOut)
@api.patch("/candidates/{candidate_id}", response_model=UserOut)
@api.put("/admin/candidates/{candidate_id}", response_model=UserOut)
@api.patch("/admin/candidates/{candidate_id}", response_model=UserOut)
def update_candidate(
    candidate_id: UUID,
    payload: CandidateUpdate,
    admin: AdminUser,
    db: DbSession,
) -> User:
    candidate = candidate_record(db, candidate_id)
    if candidate is None:
        raise HTTPException(status_code=404, detail="Candidate not found")

    required_fields = {"full_name", "email", "primary_skill", "is_active"}
    for field in payload.model_fields_set:
        value = getattr(payload, field)
        if value is None and field in required_fields:
            raise HTTPException(status_code=422, detail=f"{field} cannot be null")
        if field == "email" and value is not None:
            normalized_email = str(value).lower()
            existing = db.scalar(
                select(User.id).where(
                    User.email == normalized_email,
                    User.id != candidate.id,
                )
            )
            if existing is not None:
                raise HTTPException(
                    status_code=409, detail="An account with this email already exists"
                )
            value = normalized_email
        setattr(candidate, field, value)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="An account with this email already exists"
        ) from error
    db.refresh(candidate)
    return candidate


@api.delete("/candidates/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
@api.delete("/admin/candidates/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_candidate(candidate_id: UUID, admin: AdminUser, db: DbSession) -> Response:
    candidate = candidate_record(db, candidate_id)
    if candidate is None:
        raise HTTPException(status_code=404, detail="Candidate not found")
    db.delete(candidate)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@api.post(
    "/admin/invitations",
    response_model=InvitationCreated,
    status_code=status.HTTP_201_CREATED,
)
@api.post(
    "/candidates",
    response_model=InvitationCreated,
    status_code=status.HTTP_201_CREATED,
)
def invite_candidate(
    payload: InvitationCreate,
    admin: AdminUser,
    db: DbSession,
) -> InvitationCreated:
    email = str(payload.email).lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    if db.scalar(
        select(CandidateInvitation.id).where(
            CandidateInvitation.email == email,
            CandidateInvitation.used_at.is_(None),
            CandidateInvitation.expires_at > datetime.now(timezone.utc),
        )
    ):
        raise HTTPException(status_code=409, detail="An active invitation already exists")

    token = new_session_token()
    expires_at = datetime.now(timezone.utc) + timedelta(hours=48)
    invitation = CandidateInvitation(
        token_hash=digest_token(token),
        email=email,
        full_name=payload.full_name,
        mobile_number=payload.mobile_number,
        primary_skill=payload.primary_skill,
        qualification=payload.qualification,
        invited_by=admin.id,
        expires_at=expires_at,
    )
    db.add(invitation)
    db.commit()
    return InvitationCreated(
        id=invitation.id,
        email=invitation.email,
        full_name=invitation.full_name,
        mobile_number=invitation.mobile_number,
        primary_skill=invitation.primary_skill,
        qualification=invitation.qualification,
        expires_at=invitation.expires_at,
        activation_token=token,
    )


@api.get("/admin/assessments", response_model=list[AssessmentOut])
def admin_list_assessments(admin: AdminUser, db: DbSession) -> list[Assessment]:
    return list(
        db.scalars(select(Assessment).order_by(Assessment.created_at.desc()))
    )


@api.get("/assessments", response_model=list[AssessmentOut])
def list_permitted_assessments(user: CurrentUser, db: DbSession) -> list[Assessment]:
    statement = select(Assessment)
    if user.role == "candidate":
        statement = statement.join(
            AssessmentAssignment, AssessmentAssignment.assessment_id == Assessment.id
        ).where(AssessmentAssignment.candidate_id == user.id)
    return list(
        db.scalars(
            statement.order_by(Assessment.created_at.desc())
        )
    )


@api.post(
    "/admin/assessments",
    response_model=AssessmentOut,
    status_code=status.HTTP_201_CREATED,
)
@api.post(
    "/assessments",
    response_model=AssessmentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_assessment(
    payload: AssessmentCreate,
    admin: AdminUser,
    db: DbSession,
) -> Assessment:
    assessment = Assessment(
        title=payload.title,
        description=payload.description,
        technology=payload.technology,
        duration_minutes=payload.duration_minutes,
        maximum_marks=payload.maximum_marks,
        passing_marks=payload.passing_marks,
        questions=[question.model_dump() for question in payload.questions],
        created_by=admin.id,
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return assessment


@api.post(
    "/assessments/{assessment_id}/questions",
    response_model=AssessmentOut,
    status_code=status.HTTP_200_OK,
)
def add_assessment_questions(
    assessment_id: UUID,
    payload: AssessmentQuestionsCreate,
    admin: AdminUser,
    db: DbSession,
) -> Assessment:
    assessment = db.get(Assessment, assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    if db.scalar(
        select(AssessmentAssignment.id).where(
            AssessmentAssignment.assessment_id == assessment.id
        )
    ):
        raise HTTPException(
            status_code=409,
            detail="Questions cannot change after an assessment has been assigned",
        )
    if len(assessment.questions) + len(payload.questions) > 30:
        raise HTTPException(
            status_code=422, detail="An assessment cannot contain more than 30 questions"
        )
    new_questions = [question.model_dump() for question in payload.questions]
    assessment.questions = [*assessment.questions, *new_questions]
    assessment.maximum_marks += sum(question["max_marks"] for question in new_questions)
    db.commit()
    db.refresh(assessment)
    return assessment


@api.post(
    "/admin/assignments",
    response_model=AssignmentOut,
    status_code=status.HTTP_201_CREATED,
)
@api.post(
    "/assignments",
    response_model=AssignmentOut,
    status_code=status.HTTP_201_CREATED,
)
def assign_assessment(
    payload: AssignmentCreate,
    admin: AdminUser,
    db: DbSession,
) -> AssessmentAssignment:
    assessment = db.get(Assessment, payload.assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    if user_is_candidate(db, payload.candidate_id) is None:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if db.scalar(
        select(AssessmentAssignment.id).where(
            AssessmentAssignment.assessment_id == payload.assessment_id,
            AssessmentAssignment.candidate_id == payload.candidate_id,
        )
    ):
        raise HTTPException(status_code=409, detail="This assessment is already assigned")
    assignment = AssessmentAssignment(
        assessment_id=payload.assessment_id,
        candidate_id=payload.candidate_id,
        assigned_by=admin.id,
        due_at=payload.due_at,
    )
    db.add(assignment)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="This assessment is already assigned") from error
    db.refresh(assignment)
    return assignment


@api.get("/admin/assignments", response_model=list[AdminAssignmentOut])
def list_assignments(admin: AdminUser, db: DbSession) -> list[AdminAssignmentOut]:
    rows = db.execute(
        select(AssessmentAssignment, Assessment, User)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .join(User, User.id == AssessmentAssignment.candidate_id)
        .order_by(AssessmentAssignment.assigned_at.desc())
    ).all()
    return [
        AdminAssignmentOut(
            id=assignment.id,
            assessment_id=assessment.id,
            assessment_title=assessment.title,
            candidate_id=candidate.id,
            candidate_name=candidate.full_name,
            candidate_email=candidate.email,
            status=validated_assignment_status(assignment.status),
            due_at=assignment.due_at,
            assigned_at=assignment.assigned_at,
        )
        for assignment, assessment, candidate in rows
    ]


@api.get(
    "/candidate/assessments",
    response_model=list[CandidateAssessmentOut],
)
def candidate_assessments(
    candidate: CandidateUser,
    db: DbSession,
) -> list[CandidateAssessmentOut]:
    rows = db.execute(
        select(AssessmentAssignment, Assessment, Submission)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .outerjoin(Submission, Submission.assignment_id == AssessmentAssignment.id)
        .where(AssessmentAssignment.candidate_id == candidate.id)
        .order_by(AssessmentAssignment.assigned_at.desc())
    ).all()
    return [
        CandidateAssessmentOut(
            assignment_id=assignment.id,
            status=validated_assignment_status(assignment.status),
            due_at=assignment.due_at,
            assessment=AssessmentOut.model_validate(assessment),
            submission_id=submission.id if submission else None,
            submitted_at=submission.submitted_at if submission else None,
            score=submission.score if submission else None,
            feedback=submission.feedback if submission else None,
            answers=submission.answers if submission else None,
            question_marks=submission.question_marks if submission else None,
            percentage=(
                round(submission.score / assessment.maximum_marks * 100, 2)
                if submission and submission.score is not None
                else None
            ),
            result_status=(
                "pass"
                if submission
                and submission.score is not None
                and submission.score >= assessment.passing_marks
                else "fail"
                if submission and submission.score is not None
                else None
            ),
        )
        for assignment, assessment, submission in rows
    ]


@api.post(
    "/candidate/assessments/{assignment_id}/submissions",
    status_code=status.HTTP_201_CREATED,
)
@api.post(
    "/assignments/{assignment_id}/submit",
    status_code=status.HTTP_201_CREATED,
)
def submit_assessment(
    assignment_id: UUID,
    payload: SubmissionCreate,
    candidate: CandidateUser,
    db: DbSession,
) -> dict[str, str]:
    assignment = db.get(AssessmentAssignment, assignment_id)
    if assignment is None or assignment.candidate_id != candidate.id:
        raise HTTPException(status_code=404, detail="Assigned assessment not found")
    if assignment.status != "assigned":
        raise HTTPException(status_code=409, detail="This assessment has already been submitted")
    assessment = db.get(Assessment, assignment.assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    expected_keys = {str(index) for index in range(len(assessment.questions))}
    if set(payload.answers) != expected_keys or any(
        not answer.strip() for answer in payload.answers.values()
    ):
        raise HTTPException(
            status_code=422,
            detail="Provide a non-empty answer for every assessment question",
        )
    db.add(Submission(assignment_id=assignment.id, answers=payload.answers))
    assignment.status = "submitted"
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="This assessment has already been submitted") from error
    return {"status": "submitted"}


@api.get(
    "/admin/submissions",
    response_model=list[SubmissionForEvaluation],
)
def submissions_for_evaluation(
    admin: AdminUser,
    db: DbSession,
) -> list[SubmissionForEvaluation]:
    rows = db.execute(
        select(Submission, AssessmentAssignment, Assessment, User)
        .join(AssessmentAssignment, AssessmentAssignment.id == Submission.assignment_id)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .join(User, User.id == AssessmentAssignment.candidate_id)
        .order_by(Submission.submitted_at.desc())
    ).all()
    return [
        SubmissionForEvaluation(
            submission_id=submission.id,
            assignment_id=assignment.id,
            assessment_title=assessment.title,
            candidate_name=candidate.full_name,
            candidate_email=candidate.email,
            questions=[
                AssessmentQuestionOut.model_validate(question)
                for question in assessment.questions
            ],
            answers=submission.answers,
            question_marks=submission.question_marks,
            maximum_marks=assessment.maximum_marks,
            submitted_at=submission.submitted_at,
            score=submission.score,
            feedback=submission.feedback,
        )
        for submission, assignment, assessment, candidate in rows
    ]


@api.patch("/admin/submissions/{submission_id}/evaluation")
@api.post("/submissions/{submission_id}/evaluation")
def evaluate_submission(
    submission_id: UUID,
    payload: EvaluationUpdate,
    admin: AdminUser,
    db: DbSession,
) -> dict[str, str]:
    submission = db.get(Submission, submission_id)
    if submission is None:
        raise HTTPException(status_code=404, detail="Submission not found")
    assignment = db.get(AssessmentAssignment, submission.assignment_id)
    if assignment is None:
        raise HTTPException(status_code=404, detail="Assigned assessment not found")
    assessment = db.get(Assessment, assignment.assessment_id)
    if assessment is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    expected_keys = {str(index) for index in range(len(assessment.questions))}
    if set(payload.question_marks) != expected_keys:
        raise HTTPException(
            status_code=422, detail="Provide marks for every assessment question"
        )
    for index, question in enumerate(assessment.questions):
        if payload.question_marks[str(index)] > question["max_marks"]:
            raise HTTPException(
                status_code=422,
                detail=f"Marks for question {index + 1} exceed its maximum",
            )
    score = sum(payload.question_marks.values())
    if score > assessment.maximum_marks:
        raise HTTPException(status_code=422, detail="Total marks exceed assessment maximum")
    submission.question_marks = payload.question_marks
    submission.score = score
    submission.feedback = payload.feedback
    submission.evaluated_by = admin.id
    submission.evaluated_at = datetime.now(timezone.utc)
    assignment.status = "evaluated"
    db.commit()
    return {"status": "evaluated"}


@api.get("/admin/results", response_model=list[ResultOut])
def all_results(admin: AdminUser, db: DbSession) -> list[ResultOut]:
    rows = db.execute(
        select(Submission, AssessmentAssignment, Assessment, User)
        .join(AssessmentAssignment, AssessmentAssignment.id == Submission.assignment_id)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .join(User, User.id == AssessmentAssignment.candidate_id)
        .where(Submission.score.is_not(None))
        .order_by(Submission.evaluated_at.desc())
    ).all()
    return [result_row(*row) for row in rows]


@api.get("/candidate/results", response_model=list[ResultOut])
def candidate_results(candidate: CandidateUser, db: DbSession) -> list[ResultOut]:
    rows = db.execute(
        select(Submission, AssessmentAssignment, Assessment, User)
        .join(AssessmentAssignment, AssessmentAssignment.id == Submission.assignment_id)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .join(User, User.id == AssessmentAssignment.candidate_id)
        .where(
            AssessmentAssignment.candidate_id == candidate.id,
            Submission.score.is_not(None),
        )
        .order_by(Submission.evaluated_at.desc())
    ).all()
    return [result_row(*row) for row in rows]


@api.get("/assignments/{assignment_id}/result", response_model=ResultOut)
def assignment_result(
    assignment_id: UUID, user: CurrentUser, db: DbSession
) -> ResultOut:
    row = db.execute(
        select(Submission, AssessmentAssignment, Assessment, User)
        .join(AssessmentAssignment, AssessmentAssignment.id == Submission.assignment_id)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .join(User, User.id == AssessmentAssignment.candidate_id)
        .where(AssessmentAssignment.id == assignment_id)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Assessment result not found")
    submission, assignment, assessment, candidate = row
    if user.role == "candidate" and assignment.candidate_id != user.id:
        raise HTTPException(status_code=404, detail="Assessment result not found")
    if submission.score is None or submission.feedback is None:
        raise HTTPException(status_code=404, detail="Assessment result is not published")
    return result_row(submission, assignment, assessment, candidate)


@api.get("/dashboard", response_model=AdminDashboardOut)
@api.get("/admin/dashboard", response_model=AdminDashboardOut)
def admin_dashboard(admin: AdminUser, db: DbSession) -> AdminDashboardOut:
    total_candidates = db.scalar(
        select(func.count(User.id)).where(User.role == "candidate")
    ) or 0
    total_assessments = db.scalar(select(func.count(Assessment.id))) or 0
    pending_assessments = db.scalar(
        select(func.count(AssessmentAssignment.id)).where(
            AssessmentAssignment.status == "assigned"
        )
    ) or 0
    submitted_assessments = db.scalar(
        select(func.count(AssessmentAssignment.id)).where(
            AssessmentAssignment.status == "submitted"
        )
    ) or 0

    evaluated_scores = [
        (score, passing_marks)
        for score, passing_marks in db.execute(
        select(Submission.score, Assessment.passing_marks)
        .join(AssessmentAssignment, AssessmentAssignment.id == Submission.assignment_id)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .where(Submission.score.is_not(None))
        ).all()
        if score is not None
    ]
    passed = sum(score >= passing_marks for score, passing_marks in evaluated_scores)
    failed = len(evaluated_scores) - passed

    recent_rows = db.execute(
        select(AssessmentAssignment, Assessment, User, Submission)
        .join(Assessment, Assessment.id == AssessmentAssignment.assessment_id)
        .join(User, User.id == AssessmentAssignment.candidate_id)
        .outerjoin(Submission, Submission.assignment_id == AssessmentAssignment.id)
        .order_by(AssessmentAssignment.assigned_at.desc())
        .limit(8)
    ).all()
    recent_assessments = [
        DashboardRecentAssessment(
            candidate_name=candidate.full_name,
            assessment_title=assessment.title,
            technology=assessment.technology,
            status=validated_assignment_status(assignment.status),
            score=submission.score if submission else None,
            maximum_marks=assessment.maximum_marks,
            result_status=(
                "pass"
                if submission
                and submission.score is not None
                and submission.score >= assessment.passing_marks
                else "fail"
                if submission and submission.score is not None
                else None
            ),
        )
        for assignment, assessment, candidate, submission in recent_rows
    ]
    return AdminDashboardOut(
        total_candidates=total_candidates,
        total_assessments=total_assessments,
        pending_assessments=pending_assessments,
        submitted_assessments=submitted_assessments,
        passed=passed,
        failed=failed,
        recent_assessments=recent_assessments,
    )


def result_row(
    submission: Submission,
    assignment: AssessmentAssignment,
    assessment: Assessment,
    candidate: User,
) -> ResultOut:
    if (
        submission.score is None
        or submission.feedback is None
        or submission.evaluated_at is None
    ):
        raise ValueError("Only evaluated submissions with a published result can be returned")
    return ResultOut(
        submission_id=submission.id,
        assignment_id=assignment.id,
        candidate_id=candidate.id,
        candidate_name=candidate.full_name,
        candidate_email=candidate.email,
        assessment_id=assessment.id,
        assessment_title=assessment.title,
        submitted_at=submission.submitted_at,
        score=submission.score,
        maximum_marks=assessment.maximum_marks,
        passing_marks=assessment.passing_marks,
        percentage=round(submission.score / assessment.maximum_marks * 100, 2),
        result_status="pass" if submission.score >= assessment.passing_marks else "fail",
        feedback=submission.feedback,
        evaluated_at=submission.evaluated_at,
    )


def password_hash_needs_rehash(password_hash: str) -> bool:
    try:
        return PasswordHasher().check_needs_rehash(password_hash)
    except InvalidHashError:
        return False


app.include_router(api, prefix="/api")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
