"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import {
  Link,
  MemoryRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import AboutPage from "./pages/about";
import {
  AdminOverview,
  AssessmentsPage,
  AssignmentsPage,
  CandidateAssessmentPage,
  CandidateAssessmentsPage,
  CandidateResultsPage,
  CandidatesPage,
  CreateAssessmentPage,
  CreateCandidatePage,
  DashboardLayout,
  EvaluationsPage,
  ResultsPage,
} from "./pages/workspace";
import AuthForm from "./pages/auth";
import { AuthProvider, useAuth } from "./components/auth-provider";
import ContactPage from "./pages/contact";
import SiteFooter from "./components/site-footer";
import SiteHeader from "./components/site-header";
import HomePage from "./pages/home";
import type { Role } from "./lib/api";

const subscribeToHydration = () => () => {};
const getHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

function RequireRole({ role }: { role: Role }) {
  const { user, loading, authError, refresh } = useAuth();
  const location = useLocation();

  if (loading) return <main className="workspace-loading">Opening your secure workspace…</main>;
  if (authError) return <main className="workspace-loading" role="alert"><p>{authError}</p><button className="workspace-logout" type="button" onClick={() => void refresh()}>Retry</button></main>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/candidate/assessments"} replace />;
  }
  return <Outlet />;
}

function SignedInRedirect({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <main className="workspace-loading">Checking your session…</main>;
  if (user) return <Navigate to={user.role === "admin" ? "/admin" : "/candidate/assessments"} replace />;
  return <>{children}</>;
}

function RouteMetadata() {
  const location = useLocation();

  useEffect(() => {
    const titles: Record<string, string> = {
      "/": "Assessly — Make every interview count",
      "/about": "About us | Assessly",
      "/contact": "Contact us | Assessly",
      "/login": "Log in | Assessly",
      "/register": "Create account | Assessly",
      "/admin": "Admin workspace | Assessly",
      "/candidate/assessments": "Your assessments | Assessly",
      "/candidate/results": "Your results | Assessly",
    };
    document.title = titles[location.pathname] ?? "Assessly | Interview assessments";
    window.sessionStorage.setItem(
      "assessly-current-route",
      `${location.pathname}${location.search}${location.hash}`,
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.hash, location.pathname, location.search]);

  return null;
}

function ApplicationRoutes() {
  return (
    <>
      <RouteMetadata />
      <SiteHeader />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<SignedInRedirect><AuthForm mode="login" /></SignedInRedirect>} />
        <Route path="/register" element={<SignedInRedirect><AuthForm mode="register" /></SignedInRedirect>} />

        <Route element={<RequireRole role="admin" />}>
          <Route path="/admin" element={<DashboardLayout role="admin" />}>
            <Route index element={<AdminOverview />} />
            <Route path="candidates" element={<CandidatesPage />} />
            <Route path="candidates/new" element={<CreateCandidatePage />} />
            <Route path="assessments" element={<AssessmentsPage />} />
            <Route path="assessments/new" element={<CreateAssessmentPage />} />
            <Route path="assignments" element={<AssignmentsPage />} />
            <Route path="evaluations" element={<EvaluationsPage />} />
            <Route path="results" element={<ResultsPage />} />
          </Route>
        </Route>

        <Route element={<RequireRole role="candidate" />}>
          <Route path="/candidate" element={<DashboardLayout role="candidate" />}>
            <Route index element={<Navigate to="assessments" replace />} />
            <Route path="assessments" element={<CandidateAssessmentsPage />} />
            <Route path="assessments/:assignmentId" element={<CandidateAssessmentPage />} />
            <Route path="results" element={<CandidateResultsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<main className="workspace-loading"><h1>Page not found</h1><Link to="/">Return home</Link></main>} />
      </Routes>
      <SiteFooter />
    </>
  );
}

function NormalizeAddressBar() {
  useEffect(() => {
    if (window.location.pathname !== "/" || window.location.search || window.location.hash) {
      window.history.replaceState(null, "", "/");
    }
  }, []);

  return null;
}

export default function ClientApp() {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot,
  );

  if (!hydrated) {
    return <main className="workspace-loading">Loading Assessly…</main>;
  }

  const browserLocation = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  const initialLocation =
    window.location.pathname === "/" && new URLSearchParams(window.location.search).has("invite")
      ? `/register${window.location.search}`
      : window.location.pathname !== "/"
        ? browserLocation
        : window.sessionStorage.getItem("assessly-current-route") ?? "/";

  return (
    <AuthProvider>
      <MemoryRouter initialEntries={[initialLocation || "/"]}>
        <NormalizeAddressBar />
        <ApplicationRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}
