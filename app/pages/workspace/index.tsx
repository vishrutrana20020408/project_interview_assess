"use client";

import { Fragment, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, Outlet, useNavigate, useParams } from "react-router-dom";
import {
  apiRequest,
  formatDate,
  type AdminAssignment,
  type AdminDashboard,
  type Assessment,
  type AssessmentQuestion,
  type Candidate,
  type CandidateAssessment,
  type PendingSubmission,
  type Result,
} from "../../lib/api";
import { useAuth } from "../../components/auth-provider";

type Resource<T> = {
  data: T;
  loading: boolean;
  error: string;
  reload: () => void;
};

function useResource<T>(path: string): Resource<T> {
  const [resource, setResource] = useState<{
    path: string;
    data: T;
    loading: boolean;
    error: string;
  }>({ path, data: [] as T, loading: true, error: "" });
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest<T>(path)
      .then((response) => {
        if (active) setResource({ path, data: response, loading: false, error: "" });
      })
      .catch((cause: unknown) => {
        if (active) {
          setResource({
            path,
            data: [] as T,
            loading: false,
            error: cause instanceof Error ? cause.message : "Could not load this page.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [path, refreshKey]);

  return {
    data: resource.path === path ? resource.data : [] as T,
    loading: resource.path !== path || resource.loading,
    error: resource.path === path ? resource.error : "",
    reload: () => {
      setResource((current) => ({ ...current, loading: true, error: "" }));
      setRefreshKey((key) => key + 1);
    },
  };
}

function PageHeading({ eyebrow, title, description, action }: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="workspace-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function DataState({ loading, error, empty, children }: {
  loading: boolean;
  error: string;
  empty?: boolean;
  children: ReactNode;
}) {
  if (loading) return <p className="workspace-message">Loading…</p>;
  if (error) return <p className="workspace-message workspace-error" role="alert">{error}</p>;
  if (empty) return <p className="workspace-message">Nothing here yet. Your next step will show up when it’s ready.</p>;
  return <>{children}</>;
}

function useAction() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function run<T>(action: () => Promise<T>, confirmation: string) {
    setError("");
    setSuccess("");
    try {
      await action();
      setSuccess(confirmation);
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The request could not be completed.");
      return false;
    }
  }

  return { error, success, run };
}

function ActionMessages({ error, success }: { error: string; success: string }) {
  return (
    <>
      {error && <p className="workspace-message workspace-error" role="alert">{error}</p>}
      {success && <p className="workspace-message workspace-success" role="status">{success}</p>}
    </>
  );
}

const adminNavigation: { to: string; label: string; end?: boolean }[] = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/candidates", label: "View all candidates" },
  { to: "/admin/candidates/new", label: "Create candidates" },
  { to: "/admin/assessments", label: "View assessments" },
  { to: "/admin/assessments/new", label: "Create assessment" },
  { to: "/admin/assignments", label: "Assign assessments" },
  { to: "/admin/evaluations", label: "Evaluate assessments" },
  { to: "/admin/results", label: "View all results" },
];

const candidateNavigation = [
  { to: "/candidate/assessments", label: "View assessments" },
  { to: "/candidate/results", label: "My results" },
];

export function DashboardLayout({ role }: { role: "admin" | "candidate" }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const navigation: { to: string; label: string; end?: boolean }[] =
    role === "admin" ? adminNavigation : candidateNavigation;
  const title = role === "admin" ? "Admin workspace" : "Candidate space";
  const [signOutError, setSignOutError] = useState("");

  async function handleSignOut() {
    setSignOutError("");
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  return (
    <main className="workspace-shell" data-nav-theme="paper">
      <div className="workspace-top container">
        <div className="workspace-identity">
          <span className="workspace-avatar">{user?.full_name.slice(0, 1).toUpperCase() ?? "A"}</span>
          <span><strong>{title}</strong><small>{user?.full_name} · {user?.email}</small></span>
        </div>
        <button className="workspace-logout" type="button" onClick={() => void handleSignOut()}>Sign out</button>
      </div>
      {signOutError && <div className="container"><p className="workspace-message workspace-error" role="alert">{signOutError}</p></div>}
      <div className="container workspace-layout">
        <aside className="workspace-sidebar">
          <p className="workspace-sidebar-label">{role === "admin" ? "ADMIN TOOLS" : "CANDIDATE TOOLS"}</p>
          <nav aria-label={`${role} workspace navigation`}>
            {navigation.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}>{item.label}<span aria-hidden="true">→</span></NavLink>
            ))}
          </nav>
          <div className="sidebar-tip">
            <span aria-hidden="true">✦</span>
            <p>{role === "admin" ? "Create a fair, clear experience for every candidate." : "Your skills are more than a first impression."}</p>
          </div>
        </aside>
        <section className="workspace-content"><Outlet /></section>
      </div>
    </main>
  );
}

export function AdminOverview() {
  const dashboard = useResource<AdminDashboard>("/admin/dashboard");

  return (
    <>
      <PageHeading eyebrow="ADMIN OVERVIEW" title="A clear view of your process." description="Manage candidates, assessments, and results from one place." />
      {dashboard.loading ? <p className="workspace-message">Loading dashboard…</p> : dashboard.error ? <p className="workspace-message workspace-error" role="alert">{dashboard.error}</p> : (
        <>
          <div className="stat-grid">
            <div className="stat-card stat-lilac"><span>Total candidates</span><strong>{dashboard.data.total_candidates}</strong><small>Active candidate accounts</small></div>
            <div className="stat-card stat-green"><span>Total assessments</span><strong>{dashboard.data.total_assessments}</strong><small>Assessment library</small></div>
            <div className="stat-card stat-peach"><span>Pending assessments</span><strong>{dashboard.data.pending_assessments}</strong><small>Awaiting submission</small></div>
            <div className="stat-card stat-lilac"><span>Submitted assessments</span><strong>{dashboard.data.submitted_assessments}</strong><small>Awaiting evaluation</small></div>
            <div className="stat-card stat-green"><span>Passed</span><strong>{dashboard.data.passed}</strong><small>Published results</small></div>
            <div className="stat-card stat-peach"><span>Failed</span><strong>{dashboard.data.failed}</strong><small>Published results</small></div>
          </div>
          <div className="workspace-subheading"><h2>Recent assessments</h2></div>
          <DataState loading={false} error="" empty={!dashboard.data.recent_assessments.length}>
            <div className="data-table-wrap"><table className="data-table">
              <thead><tr><th>Candidate</th><th>Assessment</th><th>Technology</th><th>Status</th><th>Result</th></tr></thead>
              <tbody>{dashboard.data.recent_assessments.map((item, index) => <tr key={`${item.candidate_name}-${item.assessment_title}-${index}`}>
                <td>{item.candidate_name}</td><td>{item.assessment_title}</td><td>{item.technology}</td>
                <td><span className={`status-tag status-${item.status}`}>{item.status === "assigned" ? "Pending" : item.status}</span></td>
                <td>{item.result_status ? `${item.result_status === "pass" ? "Passed" : "Failed"} (${item.score}/${item.maximum_marks})` : "—"}</td>
              </tr>)}</tbody>
            </table></div>
          </DataState>
        </>
      )}
      <div className="workspace-callout">
        <div><p className="eyebrow">KEEP IT MOVING</p><h2>Make the next step a good one.</h2><p>Invite a candidate, prepare an assessment, or review the submissions ready for feedback.</p></div>
        <Link className="button button-primary" to="/admin/candidates/new">Invite a candidate <span aria-hidden="true">↗</span></Link>
      </div>
    </>
  );
}

export function CandidatesPage() {
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const { data: candidates, loading, error, reload } = useResource<Candidate[]>(
    `/admin/candidates?q=${encodeURIComponent(search)}`,
  );
  const { error: actionError, success, run } = useAction();

  async function updateCandidate(event: FormEvent<HTMLFormElement>, candidateId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const updated = await run(
      () => apiRequest(`/admin/candidates/${candidateId}`, {
        method: "PUT",
        body: {
          full_name: form.get("fullName"),
          email: form.get("email"),
          mobile_number: form.get("mobileNumber") || null,
          primary_skill: form.get("primarySkill"),
          qualification: form.get("qualification") || null,
          is_active: form.get("status") === "active",
        },
      }),
      "Candidate details updated.",
    );
    if (updated) {
      setEditingId(null);
      reload();
    }
  }

  async function deleteCandidate(candidate: Candidate) {
    if (!window.confirm(`Permanently delete ${candidate.full_name} and their assessment records?`)) return;
    const deleted = await run(
      () => apiRequest<void>(`/admin/candidates/${candidate.id}`, { method: "DELETE" }),
      "Candidate deleted.",
    );
    if (deleted) reload();
  }

  return (
    <>
      <PageHeading eyebrow="CANDIDATES" title="People make the process." description="View candidate accounts and their contact details." action={<Link className="button button-primary" to="/admin/candidates/new">Create candidate <span aria-hidden="true">↗</span></Link>} />
      <div className="field candidate-search"><label htmlFor="candidate-search">Search candidates</label><input id="candidate-search" type="search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} placeholder="Search by name or email" /></div>
      <ActionMessages error={actionError} success={success} />
      <DataState loading={loading} error={error} empty={!candidates.length}>
        <div className="data-table-wrap"><table className="data-table">
          <thead><tr><th>Candidate</th><th>Email</th><th>Mobile</th><th>Primary skill</th><th>Qualification</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>{candidates.map((candidate) => (
            <Fragment key={candidate.id}>
              <tr>
                <td><strong>{candidate.full_name}</strong></td>
                <td>{candidate.email}</td>
                <td>{candidate.mobile_number || "—"}</td>
                <td>{candidate.primary_skill || "—"}</td>
                <td>{candidate.qualification || "—"}</td>
                <td>{candidate.is_active ? "Active" : "Inactive"}</td>
                <td>{formatDate(candidate.created_at)}</td>
                <td><button className="text-link" type="button" onClick={() => setEditingId(editingId === candidate.id ? null : candidate.id)}>{editingId === candidate.id ? "Cancel" : "Edit"}</button> <button className="text-link" type="button" onClick={() => void deleteCandidate(candidate)}>Delete</button></td>
              </tr>
              {editingId === candidate.id && (
                <tr><td colSpan={8}>
                  <form className="workspace-form candidate-edit-form" onSubmit={(event) => void updateCandidate(event, candidate.id)}>
                    <div className="field"><label htmlFor={`candidate-name-${candidate.id}`}>Full name</label><input id={`candidate-name-${candidate.id}`} name="fullName" defaultValue={candidate.full_name} minLength={2} maxLength={160} required /></div>
                    <div className="field"><label htmlFor={`candidate-email-${candidate.id}`}>Email</label><input id={`candidate-email-${candidate.id}`} name="email" type="email" defaultValue={candidate.email} required /></div>
                    <div className="field"><label htmlFor={`candidate-mobile-${candidate.id}`}>Mobile number</label><input id={`candidate-mobile-${candidate.id}`} name="mobileNumber" defaultValue={candidate.mobile_number ?? ""} maxLength={32} /></div>
                    <div className="field"><label htmlFor={`candidate-skill-${candidate.id}`}>Primary skill</label><input id={`candidate-skill-${candidate.id}`} name="primarySkill" defaultValue={candidate.primary_skill ?? ""} maxLength={120} required /></div>
                    <div className="field"><label htmlFor={`candidate-qualification-${candidate.id}`}>Qualification</label><input id={`candidate-qualification-${candidate.id}`} name="qualification" defaultValue={candidate.qualification ?? ""} maxLength={180} /></div>
                    <div className="field"><label htmlFor={`candidate-status-${candidate.id}`}>Status</label><select id={`candidate-status-${candidate.id}`} name="status" defaultValue={candidate.is_active ? "active" : "inactive"}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
                    <button className="button button-primary" type="submit">Save changes</button>
                  </form>
                </td></tr>
              )}
            </Fragment>
          ))}</tbody>
        </table></div>
      </DataState>
    </>
  );
}

export function CreateCandidatePage() {
  const { error, success, run } = useAction();
  const [activationUrl, setActivationUrl] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await run(
      async () => {
        const invitation = await apiRequest<{ activation_token: string }>("/admin/invitations", {
          method: "POST",
          body: {
            full_name: form.get("fullName"),
            email: form.get("email"),
            mobile_number: form.get("mobileNumber") || null,
            primary_skill: form.get("primarySkill"),
            qualification: form.get("qualification") || null,
          },
        });
        setActivationUrl(`${window.location.origin}/?invite=${encodeURIComponent(invitation.activation_token)}`);
      },
      "Candidate invitation created. Share the one-time activation link securely.",
    );
    if (created) formElement.reset();
  }

  return (
    <>
      <PageHeading eyebrow="CANDIDATE INVITATION" title="Create a candidate account." description="Invite a candidate to finish registration. Their password is set by them and hashed only by the API." />
      <form className="workspace-form form-card" onSubmit={(event) => void handleSubmit(event)}>
        <div className="field"><label htmlFor="candidate-name">Candidate name</label><input id="candidate-name" name="fullName" minLength={2} maxLength={160} required /></div>
        <div className="field"><label htmlFor="candidate-email">Candidate email</label><input id="candidate-email" name="email" type="email" required /></div>
        <div className="field"><label htmlFor="candidate-mobile">Mobile number <span>(optional)</span></label><input id="candidate-mobile" name="mobileNumber" type="tel" maxLength={32} /></div>
        <div className="field"><label htmlFor="candidate-skill">Primary skill</label><input id="candidate-skill" name="primarySkill" maxLength={120} required /></div>
        <div className="field"><label htmlFor="candidate-qualification">Qualification <span>(optional)</span></label><input id="candidate-qualification" name="qualification" maxLength={180} /></div>
        <ActionMessages error={error} success={success} />
        {activationUrl && <div className="invite-link"><label htmlFor="activation-link">One-time activation link</label><input id="activation-link" readOnly value={activationUrl} onFocus={(event) => event.currentTarget.select()} /><small>Expires in 48 hours. Share it directly with this candidate; do not post it publicly.</small></div>}
        <button className="button button-primary" type="submit">Create invitation <span aria-hidden="true">↗</span></button>
      </form>
    </>
  );
}

export function AssessmentsPage() {
  const { data: assessments, loading, error } = useResource<Assessment[]>("/admin/assessments");
  return (
    <>
      <PageHeading eyebrow="ASSESSMENT LIBRARY" title="Assessments with purpose." description="Review the prompts available to assign to candidates." action={<Link className="button button-primary" to="/admin/assessments/new">Create assessment <span aria-hidden="true">↗</span></Link>} />
      <DataState loading={loading} error={error} empty={!assessments.length}>
        <div className="record-list">{assessments.map((assessment) => <article className="record-card" key={assessment.id}>
          <div><span className="record-kicker">{assessment.technology} · {assessment.duration_minutes} MINUTES · {assessment.maximum_marks} MARKS</span><h2>{assessment.title}</h2><p>{assessment.description}</p><small>{assessment.questions.length} questions · Pass mark {assessment.passing_marks}</small></div>
          <Link className="text-link" to="/admin/assignments">Assign <span aria-hidden="true">→</span></Link>
        </article>)}</div>
      </DataState>
    </>
  );
}

export function CreateAssessmentPage() {
  const { error, success, run } = useAction();
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([{ prompt: "", max_marks: 10 }]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await run(
      () => apiRequest<Assessment>("/admin/assessments", {
        method: "POST",
        body: {
          title: form.get("title"),
          description: form.get("description"),
          technology: form.get("technology"),
          duration_minutes: Number(form.get("durationMinutes")),
          maximum_marks: Number(form.get("maximumMarks")),
          passing_marks: Number(form.get("passingMarks")),
          questions,
        },
      }),
      "Assessment created.",
    );
    if (created) {
      formElement.reset();
      setQuestions([{ prompt: "", max_marks: 10 }]);
    }
  }

  const questionMarksTotal = questions.reduce((total, question) => total + question.max_marks, 0);

  return (
    <>
      <PageHeading eyebrow="ASSESSMENT BUILDER" title="Create a thoughtful challenge." description="Define the technology, time limit, grading thresholds, and individually scored questions." />
      <form className="workspace-form form-card" onSubmit={(event) => void handleSubmit(event)}>
        <div className="field"><label htmlFor="assessment-title">Assessment title</label><input id="assessment-title" name="title" minLength={3} maxLength={180} placeholder="e.g. Product thinking exercise" required /></div>
        <div className="field"><label htmlFor="assessment-description">Instructions for candidates <span>(optional)</span></label><textarea id="assessment-description" name="description" maxLength={4000} placeholder="Explain the context and expectations." /></div>
        <div className="field"><label htmlFor="assessment-technology">Technology</label><input id="assessment-technology" name="technology" maxLength={120} required /></div>
        <div className="field"><label htmlFor="assessment-duration">Duration (minutes)</label><input id="assessment-duration" name="durationMinutes" type="number" min="1" max="1440" defaultValue="60" required /></div>
        <div className="field"><label htmlFor="assessment-maximum">Maximum marks</label><input id="assessment-maximum" name="maximumMarks" type="number" min="1" value={questionMarksTotal} readOnly required /><small className="field-hint">Calculated from the question maximum marks.</small></div>
        <div className="field"><label htmlFor="assessment-passing">Passing marks</label><input id="assessment-passing" name="passingMarks" type="number" min="0" max={questionMarksTotal} required /></div>
        <div className="field">
          <span className="field-label">Questions</span>
          {questions.map((question, index) => (
            <div className="assessment-question-editor" key={index}>
              <div className="field"><label htmlFor={`question-prompt-${index}`}>Question {index + 1}</label><textarea id={`question-prompt-${index}`} value={question.prompt} maxLength={2000} onChange={(event) => {
                const prompt = event.currentTarget.value;
                setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, prompt } : item));
              }} required /></div>
              <div className="field"><label htmlFor={`question-marks-${index}`}>Maximum marks</label><input id={`question-marks-${index}`} type="number" min="1" max="100000" value={question.max_marks} onChange={(event) => {
                const max_marks = Number(event.currentTarget.value);
                setQuestions((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, max_marks } : item));
              }} required /></div>
              {questions.length > 1 && <button className="text-link" type="button" onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remove question</button>}
            </div>
          ))}
          <small className="field-hint">Question marks total: {questionMarksTotal}. Add up to 30 questions.</small>
          <button className="text-link" type="button" disabled={questions.length >= 30} onClick={() => setQuestions((current) => [...current, { prompt: "", max_marks: 10 }])}>Add a question</button>
        </div>
        <ActionMessages error={error} success={success} />
        <button className="button button-primary" type="submit">Create assessment <span aria-hidden="true">↗</span></button>
      </form>
    </>
  );
}

export function AssignmentsPage() {
  const candidates = useResource<Candidate[]>("/admin/candidates");
  const assessments = useResource<Assessment[]>("/admin/assessments");
  const assignments = useResource<AdminAssignment[]>("/admin/assignments");
  const { error, success, run } = useAction();
  const activeCandidates = candidates.data.filter((candidate) => candidate.is_active);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const created = await run(
      () => apiRequest("/admin/assignments", {
        method: "POST",
        body: {
          candidate_id: form.get("candidateId"),
          assessment_id: form.get("assessmentId"),
          due_at: form.get("dueAt") ? new Date(String(form.get("dueAt"))).toISOString() : null,
        },
      }),
      "Assessment assigned to the candidate.",
    );
    if (created) {
      formElement.reset();
      assignments.reload();
    }
  }

  return (
    <>
      <PageHeading eyebrow="ASSESSMENT ASSIGNMENTS" title="Put the right work in reach." description="Assign a ready assessment to a candidate and keep track of the next steps." />
      <form className="workspace-form form-card" onSubmit={(event) => void handleSubmit(event)}>
        <div className="field"><label htmlFor="assignment-candidate">Candidate</label><select id="assignment-candidate" name="candidateId" defaultValue="" required><option value="" disabled>Select an active candidate</option>{activeCandidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.full_name} · {candidate.email}</option>)}</select></div>
        <div className="field"><label htmlFor="assignment-assessment">Assessment</label><select id="assignment-assessment" name="assessmentId" defaultValue="" required><option value="" disabled>Select an assessment</option>{assessments.data.map((assessment) => <option key={assessment.id} value={assessment.id}>{assessment.title}</option>)}</select></div>
        <div className="field"><label htmlFor="assignment-due">Due date (optional)</label><input id="assignment-due" name="dueAt" type="datetime-local" /></div>
        {candidates.error && <p className="workspace-message workspace-error" role="alert">{candidates.error}</p>}
        {assessments.error && <p className="workspace-message workspace-error" role="alert">{assessments.error}</p>}
        <ActionMessages error={error} success={success} />
        <button className="button button-primary" type="submit" disabled={!activeCandidates.length || !assessments.data.length}>Assign assessment <span aria-hidden="true">↗</span></button>
      </form>
      <div className="workspace-subheading"><h2>Current assignments</h2><span>{assignments.data.length}</span></div>
      <DataState loading={assignments.loading} error={assignments.error} empty={!assignments.data.length}>
        <div className="data-table-wrap"><table className="data-table">
          <thead><tr><th>Assessment</th><th>Candidate</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>{assignments.data.map((assignment) => <tr key={assignment.id}><td><strong>{assignment.assessment_title}</strong></td><td>{assignment.candidate_name}</td><td>{formatDate(assignment.due_at)}</td><td><span className={`status-tag status-${assignment.status}`}>{assignment.status}</span></td></tr>)}</tbody>
        </table></div>
      </DataState>
    </>
  );
}

export function EvaluationsPage() {
  const { data: submissions, loading, error, reload } = useResource<PendingSubmission[]>("/admin/submissions");
  const { error: actionError, success, run } = useAction();

  async function handleEvaluation(event: FormEvent<HTMLFormElement>, submissionId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submission = submissions.find((item) => item.submission_id === submissionId);
    if (!submission) return;
    const question_marks = Object.fromEntries(
      submission.questions.map((_, index) => [
        String(index),
        Number(form.get(`mark-${index}`)),
      ]),
    );
    const saved = await run(
      () => apiRequest(`/admin/submissions/${submissionId}/evaluation`, {
        method: "PATCH",
        body: { question_marks, feedback: form.get("feedback") },
      }),
      "Evaluation saved and the result published to the candidate.",
    );
    if (saved) reload();
  }

  return (
    <>
      <PageHeading eyebrow="EVALUATION QUEUE" title="Thoughtful feedback goes further." description="Review candidate responses, score each answer against its maximum marks, and leave useful feedback." />
      <ActionMessages error={actionError} success={success} />
      <DataState loading={loading} error={error} empty={!submissions.length}>
        <div className="evaluation-list">{submissions.map((submission) => <article className="evaluation-card" key={submission.submission_id}>
          <div className="evaluation-header"><div><span className="record-kicker">{submission.candidate_name} · {submission.candidate_email}</span><h2>{submission.assessment_title}</h2></div><span className="status-tag status-submitted">{submission.score === null ? "Needs review" : `Scored ${submission.score}/${submission.maximum_marks}`}</span></div>
          <div className="answer-list">{submission.questions.map((question, index) => <div key={`${submission.submission_id}-${index}`}><strong>{question.prompt} · Max {question.max_marks}</strong><p>{submission.answers[String(index)]}</p></div>)}</div>
          <form className="evaluation-form" onSubmit={(event) => void handleEvaluation(event, submission.submission_id)}>
            {submission.questions.map((question, index) => <div className="field" key={`${submission.submission_id}-mark-${index}`}><label htmlFor={`mark-${submission.submission_id}-${index}`}>Marks for question {index + 1} (0–{question.max_marks})</label><input id={`mark-${submission.submission_id}-${index}`} name={`mark-${index}`} type="number" min="0" max={question.max_marks} defaultValue={submission.question_marks[String(index)] ?? 0} required /></div>)}
            <p className="field-hint">The total score and pass/fail result are calculated when you publish.</p>
            <div className="field"><label htmlFor={`feedback-${submission.submission_id}`}>Feedback</label><textarea id={`feedback-${submission.submission_id}`} name="feedback" defaultValue={submission.feedback ?? ""} required /></div>
            <button className="button button-primary" type="submit">Save evaluation <span aria-hidden="true">↗</span></button>
          </form>
        </article>)}</div>
      </DataState>
    </>
  );
}

export function ResultsPage() {
  const { data: results, loading, error } = useResource<Result[]>("/admin/results");
  return (
    <>
      <PageHeading eyebrow="ALL RESULTS" title="See the whole picture." description="Reviewed assessment results across every candidate." />
      <DataState loading={loading} error={error} empty={!results.length}>
        <div className="data-table-wrap"><table className="data-table">
          <thead><tr><th>Candidate</th><th>Assessment</th><th>Score</th><th>Reviewed</th><th>Feedback</th></tr></thead>
          <tbody>{results.map((result) => <tr key={result.submission_id}><td><strong>{result.candidate_name}</strong><small className="table-subtext">{result.candidate_email}</small></td><td>{result.assessment_title}</td><td><span className="score-pill">{result.score}/{result.maximum_marks} · {result.percentage}% · {result.result_status}</span></td><td>{formatDate(result.evaluated_at)}</td><td>{result.feedback}</td></tr>)}</tbody>
        </table></div>
      </DataState>
    </>
  );
}

export function CandidateAssessmentsPage() {
  const { data: assessments, loading, error } = useResource<CandidateAssessment[]>("/candidate/assessments");
  return (
    <>
      <PageHeading eyebrow="YOUR ASSESSMENTS" title="A chance to show your thinking." description="Review your assigned assessments and see what’s ready for your response." />
      <DataState loading={loading} error={error} empty={!assessments.length}>
        <div className="record-list">{assessments.map((item) => <article className="record-card" key={item.assignment_id}>
          <div><span className="record-kicker">{item.status === "assigned" ? "PENDING" : item.status.toUpperCase()} · DUE {formatDate(item.due_at)}</span><h2>{item.assessment.title}</h2><p>{item.assessment.technology} · {item.assessment.duration_minutes} minutes · {item.assessment.maximum_marks} marks</p><p>{item.assessment.description}</p>{item.score !== null && <span className="score-pill">Score: {item.score}/{item.assessment.maximum_marks} · {item.percentage}% · {item.result_status}</span>}</div>
          <Link className="button button-primary" to={`/candidate/assessments/${item.assignment_id}`}>{item.status === "assigned" ? "Start assessment" : "View assessment"} <span aria-hidden="true">↗</span></Link>
        </article>)}</div>
      </DataState>
    </>
  );
}

export function CandidateAssessmentPage() {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const { data: assessments, loading, error, reload } = useResource<CandidateAssessment[]>("/candidate/assessments");
  const { error: actionError, success, run } = useAction();
  const item = assessments.find((assessment) => assessment.assignment_id === assignmentId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignmentId) return;
    const form = new FormData(event.currentTarget);
    const answers: Record<string, string> = {};
    item?.assessment.questions.forEach((_, index) => {
      answers[String(index)] = String(form.get(`answer-${index}`) ?? "");
    });
    const submitted = await run(
      () => apiRequest(`/candidate/assessments/${assignmentId}/submissions`, {
        method: "POST",
        body: { answers },
      }),
      "Your assessment has been submitted.",
    );
    if (submitted) {
      reload();
      navigate("/candidate/assessments", { replace: true });
    }
  }

  return (
    <>
      <PageHeading eyebrow="ASSESSMENT DETAILS" title={item?.assessment.title ?? "Your assessment"} description={item?.assessment.description ?? "Assessment details and submission."} action={<Link className="text-link" to="/candidate/assessments">← All assessments</Link>} />
      <DataState loading={loading} error={error}>
        {item && item.status === "assigned" ? (
          <form className="workspace-form form-card" onSubmit={(event) => void handleSubmit(event)}>
            <p className="form-note">Your answers are visible only to the candidate and the authorized assessment team.</p>
            {item.assessment.questions.map((question, index) => <div className="field" key={`${item.assignment_id}-${index}`}><label htmlFor={`answer-${index}`}>{index + 1}. {question.prompt} (Max {question.max_marks} marks)</label><textarea id={`answer-${index}`} name={`answer-${index}`} maxLength={10000} required /></div>)}
            <ActionMessages error={actionError} success={success} />
            <button className="button button-primary" type="submit">Submit assessment <span aria-hidden="true">↗</span></button>
          </form>
        ) : item ? (
          <div className="record-list">
            {item.assessment.questions.map((question, index) => <article className="answer-card" key={`${item.assignment_id}-${index}`}><strong>{question.prompt}</strong><p>{item.answers?.[String(index)] ?? "No response recorded."}</p>{item.question_marks && <small>{item.question_marks[String(index)]}/{question.max_marks} marks</small>}</article>)}
            {item.status === "evaluated" && <div className="workspace-callout result-callout"><div><p className="eyebrow">YOUR RESULT · {item.result_status?.toUpperCase()}</p><h2>{item.score}/{item.assessment.maximum_marks} · {item.percentage}%</h2><p>{item.feedback}</p></div></div>}
            {item.status === "submitted" && <p className="workspace-message workspace-success">Submitted on {formatDate(item.submitted_at)}. Your result will appear here after evaluation.</p>}
          </div>
        ) : <p className="workspace-message">This assessment was not found in your candidate workspace.</p>}
      </DataState>
    </>
  );
}

export function CandidateResultsPage() {
  const { data: results, loading, error } = useResource<Result[]>("/candidate/results");
  return (
    <>
      <PageHeading eyebrow="YOUR RESULTS" title="Progress worth celebrating." description="Your assessment results and feedback, visible only to you." />
      <DataState loading={loading} error={error} empty={!results.length}>
        <div className="record-list">{results.map((result) => <article className="result-card" key={result.submission_id}>
          <div><span className="record-kicker">REVIEWED {formatDate(result.evaluated_at)}</span><h2>{result.assessment_title}</h2><p>{result.feedback}</p></div>
          <span className="result-score">{result.score}<small>/{result.maximum_marks}</small><small>{result.percentage}% · {result.result_status}</small></span>
        </article>)}</div>
      </DataState>
    </>
  );
}
