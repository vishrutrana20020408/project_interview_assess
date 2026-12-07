"use client";

import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../components/auth-provider";
import type { Role } from "../../lib/api";

type AuthMode = "login" | "register";

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role>("candidate");
  const isRegister = mode === "register";
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get("invite");
  const navigate = useNavigate();
  const { signIn, signUp, acceptInvitation, authError } = useAuth();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage("");
    setIsError(false);
    try {
      const user = isRegister
        ? inviteToken
          ? await acceptInvitation(inviteToken, String(form.get("password")))
          : await signUp(
              String(form.get("name")),
              String(form.get("email")),
              String(form.get("password")),
              {
                mobile_number: String(form.get("mobileNumber") || "") || null,
                primary_skill: String(form.get("primarySkill")),
                qualification: String(form.get("qualification") || "") || null,
              },
            )
        : await signIn(
            String(form.get("email")),
            String(form.get("password")),
            selectedRole,
          );
      navigate(user.role === "admin" ? "/admin" : "/candidate/assessments", {
        replace: true,
      });
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "The request could not be completed.");
    }
  }

  return (
    <section className="auth-section" data-nav-theme="lavender">
      <div className="container auth-layout">
        <div className="auth-copy">
          <p className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT STEP, YOUR WAY</p>
          <h1>{isRegister ? "Start with what makes you" : "Good to see you"} <span>{isRegister ? "different." : "again."}</span></h1>
          <p>
            {isRegister
              ? "Create your Candidate account to explore thoughtful assessments and better interview conversations."
              : "Sign in and continue your interview journey."}
          </p>
          <div className="auth-benefits">
            <span><i>✓</i> One clear place for your interview journey</span>
            <span><i>✓</i> A process built around skills and people</span>
            <span><i>✓</i> Your own private assessment workspace</span>
          </div>
        </div>

        <div className="auth-card">
          <div className="auth-card-heading">
            <h2>{isRegister ? (inviteToken ? "Accept your invitation" : "Create a Candidate account") : "Welcome back"}</h2>
            <p>{isRegister ? (inviteToken ? "Set a password to activate your invited account." : "Candidate accounts only. Admins are provisioned securely.") : "Sign in to your Assessly space."}</p>
          </div>
          {isRegister && (
            <div className="auth-switch" aria-label="Account action">
              <Link to="/login">Log in</Link>
              <span aria-current="page">Create account</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && !inviteToken && (
              <>
                <div className="field">
                  <label htmlFor="full-name">Full name</label>
                  <input id="full-name" name="name" autoComplete="name" placeholder="Your name" minLength={2} maxLength={160} required />
                </div>
                <div className="field">
                  <label htmlFor="register-email">Email address</label>
                  <input id="register-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
                </div>
                <div className="field">
                  <label htmlFor="register-mobile">Mobile number <span>(optional)</span></label>
                  <input id="register-mobile" name="mobileNumber" type="tel" autoComplete="tel" maxLength={32} />
                </div>
                <div className="field">
                  <label htmlFor="register-skill">Primary skill</label>
                  <input id="register-skill" name="primarySkill" maxLength={120} required />
                </div>
                <div className="field">
                  <label htmlFor="register-qualification">Qualification <span>(optional)</span></label>
                  <input id="register-qualification" name="qualification" maxLength={180} />
                </div>
              </>
            )}
            {!isRegister && (
              <>
                <div className="field">
                  <label htmlFor="login-role">Sign in as</label>
                  <select
                    id="login-role"
                    name="role"
                    value={selectedRole}
                    onChange={(event) => {
                      const role = event.currentTarget.value;
                      if (role === "admin" || role === "candidate") {
                        setSelectedRole(role);
                      }
                    }}
                  >
                    <option value="admin">Admin</option>
                    <option value="candidate">Candidate</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="login-email">Email address</label>
                  <input id="login-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
                </div>
              </>
            )}
            <div className="field">
              <label htmlFor={`${mode}-password`}>Password</label>
              <input id={`${mode}-password`} name="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} placeholder="Use at least 12 characters" minLength={12} maxLength={256} required />
            </div>
            {(authError || message) && <p className={isError || authError ? "form-note form-error" : "form-note"} role={isError || authError ? "alert" : "status"}>{message || authError}</p>}
            <button className="button button-primary form-button" type="submit">
              {isRegister ? (inviteToken ? "Activate account" : "Create Candidate account") : "Log in"} <span aria-hidden="true">↗</span>
            </button>
          </form>

          <p className="auth-bottom-note">
            {isRegister
              ? <>Already have an account? <Link to="/login">Log in</Link></>
              : "Candidate accounts only. Admin access is provisioned securely."}
            <br />Passwords are securely hashed on the API server.
          </p>
        </div>
      </div>
    </section>
  );
}
