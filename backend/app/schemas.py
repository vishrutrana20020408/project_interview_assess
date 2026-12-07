from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    model_validator,
)

Role = Literal["admin", "candidate"]
Password = Annotated[str, StringConstraints(min_length=12, max_length=256)]
DisplayName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=2, max_length=160)
]
ShortText = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=180)
]
PrimarySkill = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
MobileNumber = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=5, max_length=32)
]


class UserOut(BaseModel):
    id: UUID
    full_name: str
    email: EmailStr
    role: Role
    mobile_number: str | None = None
    primary_skill: str | None = None
    qualification: str | None = None
    is_active: bool = True
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CandidateRegistration(BaseModel):
    full_name: DisplayName
    email: EmailStr
    password: Password
    mobile_number: MobileNumber | None = None
    primary_skill: PrimarySkill
    qualification: ShortText | None = None

    model_config = ConfigDict(extra="forbid")


class CandidateUpdate(BaseModel):
    full_name: DisplayName | None = None
    email: EmailStr | None = None
    mobile_number: MobileNumber | None = None
    primary_skill: PrimarySkill | None = None
    qualification: ShortText | None = None
    is_active: bool | None = None

    model_config = ConfigDict(extra="forbid")


class LoginRequest(BaseModel):
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=1, max_length=256)]
    role: Role | None = None


class InvitationCreate(BaseModel):
    full_name: DisplayName
    email: EmailStr
    mobile_number: MobileNumber | None = None
    primary_skill: PrimarySkill
    qualification: ShortText | None = None


class InvitationOut(BaseModel):
    id: UUID
    email: EmailStr
    full_name: str
    mobile_number: str | None = None
    primary_skill: str | None = None
    qualification: str | None = None
    expires_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InvitationCreated(InvitationOut):
    activation_token: str


class InvitationAccept(BaseModel):
    token: Annotated[str, StringConstraints(min_length=32, max_length=128)]
    password: Password


class AssessmentQuestionCreate(BaseModel):
    prompt: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)
    ]
    max_marks: int = Field(ge=1, le=100000)


class AssessmentQuestionOut(AssessmentQuestionCreate):
    pass


class AssessmentQuestionsCreate(BaseModel):
    questions: list[AssessmentQuestionCreate] = Field(min_length=1, max_length=30)


class AssessmentCreate(BaseModel):
    title: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=3, max_length=180)
    ]
    description: Annotated[str, StringConstraints(max_length=4000)] = ""
    technology: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
    ]
    duration_minutes: int = Field(gt=0, le=1440)
    maximum_marks: int = Field(gt=0, le=100000)
    passing_marks: int = Field(ge=0, le=100000)
    questions: list[AssessmentQuestionCreate] = Field(min_length=1, max_length=30)

    @model_validator(mode="after")
    def validate_mark_totals(self) -> "AssessmentCreate":
        if self.passing_marks > self.maximum_marks:
            raise ValueError("Passing marks cannot exceed maximum marks")
        if sum(question.max_marks for question in self.questions) != self.maximum_marks:
            raise ValueError("Question maximum marks must sum to assessment maximum marks")
        return self


class AssessmentOut(BaseModel):
    id: UUID
    title: str
    description: str
    technology: str
    duration_minutes: int
    maximum_marks: int
    passing_marks: int
    questions: list[AssessmentQuestionOut]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AssignmentCreate(BaseModel):
    assessment_id: UUID
    candidate_id: UUID
    due_at: datetime | None = None


class AssignmentOut(BaseModel):
    id: UUID
    assessment_id: UUID
    candidate_id: UUID
    status: Literal["assigned", "submitted", "evaluated"]
    due_at: datetime | None
    assigned_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CandidateAssessmentOut(BaseModel):
    assignment_id: UUID
    status: Literal["assigned", "submitted", "evaluated"]
    due_at: datetime | None
    assessment: AssessmentOut
    submission_id: UUID | None = None
    submitted_at: datetime | None = None
    score: int | None = None
    feedback: str | None = None
    answers: dict[str, str] | None = None
    question_marks: dict[str, int] | None = None
    percentage: float | None = None
    result_status: Literal["pass", "fail"] | None = None


class AdminAssignmentOut(BaseModel):
    id: UUID
    assessment_id: UUID
    assessment_title: str
    candidate_id: UUID
    candidate_name: str
    candidate_email: EmailStr
    status: Literal["assigned", "submitted", "evaluated"]
    due_at: datetime | None
    assigned_at: datetime


class SubmissionForEvaluation(BaseModel):
    submission_id: UUID
    assignment_id: UUID
    assessment_title: str
    candidate_name: str
    candidate_email: EmailStr
    questions: list[AssessmentQuestionOut]
    answers: dict[str, str]
    question_marks: dict[str, int]
    maximum_marks: int
    submitted_at: datetime
    score: int | None
    feedback: str | None


class SubmissionCreate(BaseModel):
    answers: dict[str, Annotated[str, StringConstraints(max_length=10000)]] = Field(
        min_length=1, max_length=30
    )


class EvaluationUpdate(BaseModel):
    question_marks: dict[
        str, Annotated[int, Field(ge=0, le=100000)]
    ] = Field(min_length=1, max_length=30)
    feedback: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
    ]


class ResultOut(BaseModel):
    submission_id: UUID
    assignment_id: UUID
    candidate_id: UUID
    candidate_name: str
    candidate_email: EmailStr
    assessment_id: UUID
    assessment_title: str
    submitted_at: datetime
    score: int
    maximum_marks: int
    passing_marks: int
    percentage: float
    result_status: Literal["pass", "fail"]
    feedback: str
    evaluated_at: datetime


class DashboardRecentAssessment(BaseModel):
    candidate_name: str
    assessment_title: str
    technology: str
    status: Literal["assigned", "submitted", "evaluated"]
    score: int | None
    maximum_marks: int
    result_status: Literal["pass", "fail"] | None


class AdminDashboardOut(BaseModel):
    total_candidates: int
    total_assessments: int
    pending_assessments: int
    submitted_assessments: int
    passed: int
    failed: int
    recent_assessments: list[DashboardRecentAssessment]
