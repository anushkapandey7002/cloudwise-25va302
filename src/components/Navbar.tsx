"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Cloud, LogIn, LogOut, User, X } from "lucide-react";
import type { AuthUser } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/", label: "Advisor" },
  { href: "/scenarios", label: "Scenarios" },
  { href: "/compare", label: "Compare" },
  { href: "/how-we-decide", label: "How we decide" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => setUser(data.user ?? null))
      .catch(() => setUser(null));
  }, []);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload = mode === "login" ? { email, password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed.");
      } else {
        setUser(data.user);
        setModalOpen(false);
        setPassword("");
        setError(null);
        window.dispatchEvent(new CustomEvent("cloudwise:auth-change", { detail: data.user }));
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.dispatchEvent(new CustomEvent("cloudwise:auth-change", { detail: null }));
  }

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <Link href="/" className="brand" id="nav-brand">
            <span className="brand-mark">
              <Cloud size={18} strokeWidth={2.2} />
            </span>
            <span>
              CloudWise
              <span className="brand-sub">ABES Cloud Cost Advisor</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-link ${isActive ? "active" : ""}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="nav-actions">
            {user ? (
              <>
                <span className="badge badge-primary" title={user.email}>
                  <User size={12} />
                  {user.name}
                  {user.role === "evaluator" ? " (Evaluator)" : ""}
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  id="btn-logout"
                  onClick={handleLogout}
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-sm"
                id="btn-open-auth"
                onClick={() => {
                  setError(null);
                  setModalOpen(true);
                }}
              >
                <LogIn size={14} />
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {modalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="modal-card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div>
                <h2 id="auth-modal-title" className="section-title">
                  {mode === "login" ? "Sign in to CloudWise" : "Create an account"}
                </h2>
                <p className="section-sub">
                  Manage and delete your saved cloud scenarios across devices.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                aria-label="Close sign in dialog"
                onClick={() => setModalOpen(false)}
              >
                <X size={14} />
              </button>
            </div>

            {error && (
              <div className="alert alert-error" style={{ marginBottom: 12 }}>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="stack-md">
              {mode === "register" && (
                <div className="field">
                  <label className="field-label" htmlFor="auth-name">
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    className="input"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Anurag Sharma"
                  />
                </div>
              )}

              <div className="field">
                <label className="field-label" htmlFor="auth-email">
                  Email address
                </label>
                <input
                  id="auth-email"
                  className="input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="evaluator@example.com"
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  className="input"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                />
              </div>

              <button
                type="submit"
                id="btn-auth-submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting
                  ? "Please wait..."
                  : mode === "login"
                  ? "Sign in"
                  : "Create account"}
              </button>
            </form>

            <div style={{ marginTop: 14, textAlign: "center", fontSize: "0.82rem" }}>
              {mode === "login" ? (
                <button
                  type="button"
                  style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 600, cursor: "pointer" }}
                  onClick={() => {
                    setError(null);
                    setMode("register");
                  }}
                >
                  New here? Create a free account
                </button>
              ) : (
                <button
                  type="button"
                  style={{ background: "none", border: "none", color: "var(--primary)", fontWeight: 600, cursor: "pointer" }}
                  onClick={() => {
                    setError(null);
                    setMode("login");
                  }}
                >
                  Already have an account? Sign in
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
