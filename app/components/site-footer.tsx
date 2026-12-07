"use client";

import { Link, useLocation } from "react-router-dom";
import { useAuth } from "./auth-provider";

export default function SiteFooter() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const isWorkspace = pathname.startsWith("/admin") || pathname.startsWith("/candidate");

  return (
    <footer className={`site-footer${isWorkspace ? " workspace-footer" : ""}`}>
      <div className="container footer-shell">
        <Link className="brand" to="/" aria-label="Assessly home">
          <span className="brand-mark" aria-hidden="true">✳</span>
          <span className="brand-word">assessly</span>
        </Link>
        <p className="footer-copy">{isWorkspace && user ? `${user.role === "admin" ? "Admin" : "Candidate"} workspace` : "© Assessly. Made for better conversations."}</p>
        <nav className="footer-links" aria-label="Footer navigation">
          {isWorkspace && user?.role === "admin" ? (
            <>
              <Link to="/admin">Overview</Link>
              <Link to="/admin/candidates">Candidates</Link>
              <Link to="/admin/assessments">Assessments</Link>
              <Link to="/admin/results">Results</Link>
            </>
          ) : isWorkspace && user?.role === "candidate" ? (
            <>
              <Link to="/candidate/assessments">My assessments</Link>
              <Link to="/candidate/results">My results</Link>
            </>
          ) : (
            <>
              <Link to="/about">About</Link>
              <Link to="/contact">Contact</Link>
              {user ? (
                <Link to={user.role === "admin" ? "/admin" : "/candidate/assessments"}>Workspace</Link>
              ) : (
                <Link to="/login">Sign in</Link>
              )}
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
