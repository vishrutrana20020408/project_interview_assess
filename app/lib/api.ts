export type Role = "admin" | "candidate";

export type User = {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  mobile_number: string | null;
  primary_skill: string | null;
  qualification: string | null;
  is_active: boolean;
  created_at: string;
};

export type Candidate = User;

export type AssessmentQuestion = {
  prompt: string;
  max_marks: number;
};

export type Assessment = {
  id: string;
  title: string;
  description: string;
  technology: string;
  duration_minutes: number;
  maximum_marks: number;
  passing_marks: number;
  questions: AssessmentQuestion[];
  created_at: string;
};

export type CandidateAssessment = {
  assignment_id: string;
  status: "assigned" | "submitted" | "evaluated";
  due_at: string | null;
  assessment: Assessment;
  submission_id: string | null;
  submitted_at: string | null;
  score: number | null;
  feedback: string | null;
  answers: Record<string, string> | null;
  question_marks: Record<string, number> | null;
  percentage: number | null;
  result_status: "pass" | "fail" | null;
};

export type AdminAssignment = {
  id: string;
  assessment_id: string;
  assessment_title: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  status: "assigned" | "submitted" | "evaluated";
  due_at: string | null;
  assigned_at: string;
  score?: number | null;
  maximum_marks?: number;
  result_status?: "pass" | "fail" | null;
};

export type PendingSubmission = {
  submission_id: string;
  assignment_id: string;
  assessment_title: string;
  candidate_name: string;
  candidate_email: string;
  questions: AssessmentQuestion[];
  answers: Record<string, string>;
  question_marks: Record<string, number>;
  maximum_marks: number;
  submitted_at: string;
  score: number | null;
  feedback: string | null;
};

export type Result = {
  submission_id: string;
  assignment_id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  assessment_id: string;
  assessment_title: string;
  submitted_at: string;
  score: number;
  maximum_marks: number;
  passing_marks: number;
  percentage: number;
  result_status: "pass" | "fail";
  feedback: string;
  evaluated_at: string;
};

export type AdminDashboard = {
  total_candidates: number;
  total_assessments: number;
  pending_assessments: number;
  submitted_assessments: number;
  passed: number;
  failed: number;
  recent_assessments: {
    candidate_name: string;
    assessment_title: string;
    technology: string;
    status: "assigned" | "submitted" | "evaluated";
    score: number | null;
    maximum_marks: number;
    result_status: "pass" | "fail" | null;
  }[];
};

type ApiOptions = Omit<RequestInit, "body"> & { body?: unknown };

const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api").replace(/\/$/, "");

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers,
      credentials: "include",
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Cannot connect to the Assessly API. Check that the backend is running and try again.");
    }
    throw error;
  }

  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      typeof payload === "object" && payload !== null && "detail" in payload
        ? (payload as { detail: unknown }).detail
        : null;
    const message = Array.isArray(detail)
      ? detail.map((item) => (typeof item === "object" && item !== null && "msg" in item ? String(item.msg) : String(item))).join(", ")
      : typeof detail === "string"
        ? detail
        : "The request could not be completed.";
    throw new Error(message);
  }
  return payload as T;
}

export function formatDate(value: string | null) {
  if (!value) return "No due date";
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
}
