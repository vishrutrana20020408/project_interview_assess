"""Add candidate profiles and mark-based assessments.

Revision ID: 20261207_02
Revises: 20261207_01
"""

from typing import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261207_02"
down_revision: str | None = "20261207_01"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("mobile_number", sa.String(length=32)))
    op.add_column("users", sa.Column("primary_skill", sa.String(length=120)))
    op.add_column("users", sa.Column("qualification", sa.String(length=180)))
    op.execute(
        "UPDATE users SET primary_skill = 'General' "
        "WHERE role = 'candidate' AND primary_skill IS NULL"
    )

    op.add_column(
        "candidate_invitations", sa.Column("mobile_number", sa.String(length=32))
    )
    op.add_column(
        "candidate_invitations", sa.Column("primary_skill", sa.String(length=120))
    )
    op.add_column(
        "candidate_invitations", sa.Column("qualification", sa.String(length=180))
    )
    op.execute(
        "UPDATE candidate_invitations SET primary_skill = 'General' "
        "WHERE primary_skill IS NULL"
    )

    op.add_column(
        "assessments",
        sa.Column(
            "technology",
            sa.String(length=120),
            server_default="General",
            nullable=False,
        ),
    )
    op.add_column(
        "assessments",
        sa.Column(
            "duration_minutes",
            sa.Integer(),
            server_default="60",
            nullable=False,
        ),
    )
    op.add_column(
        "assessments",
        sa.Column("maximum_marks", sa.Integer(), server_default="100", nullable=False),
    )
    op.add_column(
        "assessments",
        sa.Column("passing_marks", sa.Integer(), server_default="50", nullable=False),
    )
    op.execute(
        """
        UPDATE assessments
        SET questions = (
            SELECT jsonb_agg(
                jsonb_build_object(
                    'prompt',
                    question.value,
                    'max_marks',
                    100 / jsonb_array_length(assessments.questions)
                    + CASE
                        WHEN question.ordinality <=
                            100 % jsonb_array_length(assessments.questions)
                        THEN 1
                        ELSE 0
                    END
                )
                ORDER BY question.ordinality
            )
            FROM jsonb_array_elements_text(assessments.questions)
                WITH ORDINALITY AS question(value, ordinality)
        ),
        maximum_marks = 100,
        passing_marks = 50
        WHERE jsonb_typeof(questions) = 'array'
          AND jsonb_array_length(questions) > 0
        """
    )
    op.alter_column("assessments", "technology", server_default=None)
    op.alter_column("assessments", "duration_minutes", server_default=None)
    op.alter_column("assessments", "maximum_marks", server_default=None)
    op.alter_column("assessments", "passing_marks", server_default=None)
    op.create_check_constraint(
        "ck_assessment_duration_positive", "assessments", "duration_minutes > 0"
    )
    op.create_check_constraint(
        "ck_assessment_maximum_marks_positive", "assessments", "maximum_marks > 0"
    )
    op.create_check_constraint(
        "ck_assessment_passing_marks_range",
        "assessments",
        "passing_marks >= 0 AND passing_marks <= maximum_marks",
    )

    op.add_column(
        "assessment_submissions",
        sa.Column(
            "question_marks",
            sa.dialects.postgresql.JSONB(astext_type=sa.Text()),
            server_default="{}",
            nullable=False,
        ),
    )
    op.alter_column("assessment_submissions", "question_marks", server_default=None)
    op.drop_constraint(
        "ck_submission_score_range", "assessment_submissions", type_="check"
    )
    op.create_check_constraint(
        "ck_submission_score_nonnegative",
        "assessment_submissions",
        "score IS NULL OR score >= 0",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_submission_score_nonnegative", "assessment_submissions", type_="check"
    )
    op.create_check_constraint(
        "ck_submission_score_range",
        "assessment_submissions",
        "score IS NULL OR (score >= 0 AND score <= 100)",
    )
    op.drop_column("assessment_submissions", "question_marks")

    op.drop_constraint("ck_assessment_passing_marks_range", "assessments", type_="check")
    op.drop_constraint("ck_assessment_maximum_marks_positive", "assessments", type_="check")
    op.drop_constraint("ck_assessment_duration_positive", "assessments", type_="check")
    op.execute(
        """
        UPDATE assessments
        SET questions = (
            SELECT jsonb_agg(question.value -> 'prompt' ORDER BY question.ordinality)
            FROM jsonb_array_elements(assessments.questions)
                WITH ORDINALITY AS question(value, ordinality)
        )
        """
    )
    op.drop_column("assessments", "passing_marks")
    op.drop_column("assessments", "maximum_marks")
    op.drop_column("assessments", "duration_minutes")
    op.drop_column("assessments", "technology")
    op.drop_column("candidate_invitations", "qualification")
    op.drop_column("candidate_invitations", "primary_skill")
    op.drop_column("candidate_invitations", "mobile_number")
    op.drop_column("users", "qualification")
    op.drop_column("users", "primary_skill")
    op.drop_column("users", "mobile_number")
