"use client";

import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "./auth-provider";

export default function SiteHeader() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [hidden, setHidden] = useState(false);
  const [theme, setTheme] = useState("transparent");
  const [signOutError, setSignOutError] = useState("");
  const previousY = useRef(0);
  const isWorkspace = location.pathname.startsWith("/admin") || location.pathname.startsWith("/candidate");

  useEffect(() => {
    previousY.current = window.scrollY;
    const updateHeader = () => {
      const y = window.scrollY;
      if (y < 45) {
        setHidden(false);
      } else if (y > previousY.current + 3) {
        setHidden(true);
      } else if (y < previousY.current - 3) {
        setHidden(false);
      }
      previousY.current = y;

      const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-nav-theme]"));
      const marker = Math.min(window.innerHeight * 0.34, 260);
      const active = sections.find((section) => {
        const bounds = section.getBoundingClientRect();
        return bounds.top <= marker && bounds.bottom > marker;
      });
      setTheme(y < 45 ? "transparent" : active?.dataset.navTheme ?? "paper");
    };

    const frame = window.requestAnimationFrame(() => {
      setHidden(false);
      updateHeader();
    });
    window.addEventListener("scroll", updateHeader, { passive: true });
    window.addEventListener("resize", updateHeader);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateHeader);
      window.removeEventListener("resize", updateHeader);
    };
  }, [location.pathname]);

  async function handleSignOut() {
    setSignOutError("");
    try {
      await signOut();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Could not sign out.");
    }
  }

  // Workspace pages have their own role-specific navigation and account controls.
  if (isWorkspace) return null;

  return (
    <header
      className={`site-header${hidden ? " site-header-hidden" : ""}`}
      data-theme={theme}
      inert={hidden}
    >
      <nav className="container nav-shell" aria-label="Main navigation">
        <Link className="brand" to="/" aria-label="Assessly home">
          <span className="brand-mark" aria-hidden="true">✳</span>
          <span className="brand-word">assessly</span>
        </Link>
        <div className="nav-links">
          <NavLink to="/about">About us</NavLink>
          <NavLink to="/contact">Contact us</NavLink>
          {user ? (
            <>
              {user.role === "admin" && (
                <Link className="nav-dashboard" to="/admin/candidates/new">Register candidate</Link>
              )}
              <Link className="nav-dashboard" to={user.role === "admin" ? "/admin" : "/candidate/assessments"}>Workspace</Link>
              <button className="nav-signout" type="button" onClick={() => void handleSignOut()}>Sign out</button>
              {signOutError && <span className="nav-error" role="alert">{signOutError}</span>}
            </>
          ) : (
            <NavLink className="nav-login" to="/login">Login</NavLink>
          )}
        </div>
      </nav>
    </header>
  );
}
