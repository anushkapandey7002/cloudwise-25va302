"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, GitCompare, Trash2 } from "lucide-react";
import { formatInr } from "@/lib/calculator";
import type { AuthUser, SavedScenario } from "@/lib/types";

export default function ScenariosPage() {
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mineOnly, setMineOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function load(filterMine: boolean) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/scenarios${filterMine ? "?mine=true" : ""}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load scenarios.");
        setScenarios([]);
      } else {
        setScenarios(data.scenarios || []);
      }
    } catch {
      setError("Network error while loading saved scenarios.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null))
      .catch(() => setUser(null));

    load(false);

    const onAuthChange = (e: Event) => {
      const custom = e as CustomEvent<AuthUser | null>;
      setUser(custom.detail ?? null);
      if (!custom.detail) setMineOnly(false);
      load(false);
    };
    window.addEventListener("cloudwise:auth-change", onAuthChange);
    return () => window.removeEventListener("cloudwise:auth-change", onAuthChange);
  }, []);

  async function handleDelete(id: string) {
    const res = await fetch(`/api/scenarios/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Delete failed.");
      return;
    }
    setScenarios((prev) => prev.filter((s) => s.id !== id));
  }

  async function copyShareUrl(id: string) {
    const url = `${window.location.origin}/scenario/${id}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  return (
    <div className="stack-lg">
      <div className="hero-header">
        <div>
          <h1 className="hero-title">Saved Cloud Scenarios</h1>
          <p className="hero-desc">
            Every scenario is persisted in Neon Postgres with its own shareable{" "}
            <span className="mono">/scenario/&#123;id&#125;</span> link — surviving server restarts and redeploys.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {user && (
            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${!mineOnly ? "active" : ""}`}
                onClick={() => {
                  setMineOnly(false);
                  load(false);
                }}
              >
                All saved
              </button>
              <button
                type="button"
                className={`tab-btn ${mineOnly ? "active" : ""}`}
                onClick={() => {
                  setMineOnly(true);
                  load(true);
                }}
              >
                Mine
              </button>
            </div>
          )}
          <Link href="/compare" className="btn">
            <GitCompare size={15} />
            Compare two
          </Link>
          <Link href="/" className="btn btn-primary">
            New scenario
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert alert-warn">
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card">
          <p style={{ margin: 0, color: "var(--ink-muted)" }}>Loading saved scenarios...</p>
        </div>
      ) : scenarios.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: 40 }}>
          <h2 className="section-title">No saved scenarios yet</h2>
          <p className="section-sub" style={{ marginBottom: 16 }}>
            Model a workload on the Advisor page and click <strong>Save &amp; get link</strong> to store it in Postgres.
          </p>
          <Link href="/" className="btn btn-primary">
            Open Advisor
          </Link>
        </div>
      ) : (
        <div className="grid-2">
          {scenarios.map((sc) => {
            const canDelete =
              user && (user.role === "evaluator" || (sc.ownerId && sc.ownerId === user.id));
            return (
              <article key={sc.id} className="card stack-md">
                <div className="card-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h2 className="section-title">{sc.name}</h2>
                    <p className="section-sub mono">
                      /scenario/{sc.id} · {new Date(sc.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <span className="badge badge-primary">{sc.estimate.recommendation.serviceModel}</span>
                    <span className="badge badge-indigo">{sc.estimate.recommendation.deploymentModel}</span>
                  </div>
                </div>

                <div className="grid-3" style={{ gap: 10 }}>
                  <div className="kpi-box">
                    <div className="kpi-label">Lowest / mo</div>
                    <div className="kpi-val mono" style={{ fontSize: "1rem" }}>
                      {formatInr(sc.estimate.recommendation.cheapestMonthlyTotal)}
                    </div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">Peak RPS</div>
                    <div className="kpi-val mono" style={{ fontSize: "1rem" }}>
                      {sc.estimate.workloadSummary.peakRps}
                    </div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">SLA Breaches</div>
                    <div className="kpi-val mono" style={{ fontSize: "1rem" }}>
                      {sc.estimate.elasticity.iaas.slaBreachCount} hr(s)
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Link href={`/scenario/${sc.id}`} className="btn btn-sm btn-primary">
                      <ExternalLink size={13} />
                      Open
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => copyShareUrl(sc.id)}
                    >
                      {copiedId === sc.id ? <Check size={13} /> : <Copy size={13} />}
                      {copiedId === sc.id ? "Copied" : "Share"}
                    </button>
                    <Link href={`/compare?left=${sc.id}`} className="btn btn-sm">
                      <GitCompare size={13} />
                      Compare
                    </Link>
                  </div>
                  {canDelete && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDelete(sc.id)}
                      aria-label={`Delete ${sc.name}`}
                    >
                      <Trash2 size={13} />
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
