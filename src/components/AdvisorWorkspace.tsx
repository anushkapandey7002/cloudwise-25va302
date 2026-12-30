"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Bookmark,
  Check,
  Code2,
  Copy,
  FileDown,
  GitCompare,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { estimateWorkload, formatInr } from "@/lib/calculator";
import { SYSTEM_PARAMETERS } from "@/lib/config";
import { DEFAULT_WORKLOAD, WORKLOAD_PRESETS } from "@/lib/presets";
import { exportScenarioPdf } from "@/lib/pdfReport";
import type { VmSelection, WorkloadContext, WorkloadInput } from "@/lib/types";
import {
  BreakEvenChart,
  CostBreakdownChart,
  ElasticityChart,
  MixedPlanChart,
} from "./Charts";

export default function AdvisorWorkspace({
  initialWorkload,
  readOnly = false,
  scenarioId,
  scenarioSharePath,
}: {
  initialWorkload?: WorkloadInput;
  readOnly?: boolean;
  scenarioId?: string;
  scenarioSharePath?: string;
}) {
  const [workload, setWorkload] = useState<WorkloadInput>(
    initialWorkload ? { ...initialWorkload, trafficCurve: [...initialWorkload.trafficCurve] } : DEFAULT_WORKLOAD
  );
  const [activePreset, setActivePreset] = useState<string>(initialWorkload ? "" : "food-delivery");
  const [elasticPlatform, setElasticPlatform] = useState<"iaas" | "paas">("iaas");
  const [showApiJson, setShowApiJson] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedLink, setSavedLink] = useState<string | null>(scenarioSharePath ?? null);
  const [copied, setCopied] = useState(false);

  const estimate = useMemo(() => estimateWorkload(workload), [workload]);
  const activeElasticity =
    elasticPlatform === "iaas" ? estimate.elasticity.iaas : estimate.elasticity.paas;

  const costOptions = [
    estimate.costs.onDemandIaas,
    estimate.costs.reservedIaas,
    estimate.costs.mixedIaas,
    estimate.costs.paas,
    estimate.costs.saas,
    estimate.costs.onPremise,
  ];

  function applyPreset(presetId: string) {
    const found = WORKLOAD_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setActivePreset(presetId);
    setWorkload({
      ...found.workload,
      trafficCurve: [...found.workload.trafficCurve],
    });
    setSavedLink(null);
    setSaveError(null);
  }

  function updateHour(hourIndex: number, value: string) {
    const num = Math.max(0, Math.min(100000, Number(value) || 0));
    setActivePreset("");
    setWorkload((prev) => {
      const nextCurve = [...prev.trafficCurve];
      nextCurve[hourIndex] = num;
      return { ...prev, trafficCurve: nextCurve };
    });
    setSavedLink(null);
  }

  async function handleSaveScenario() {
    setSaving(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(workload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || "Could not save scenario.");
      } else {
        setSavedLink(data.shareUrl);
      }
    } catch {
      setSaveError("Network error while saving scenario. Check your connection.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyLink() {
    if (!savedLink) return;
    const fullUrl =
      typeof window !== "undefined" ? `${window.location.origin}${savedLink}` : savedLink;
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const maxCurveValue = Math.max(10, ...workload.trafficCurve);

  return (
    <div className="stack-lg">
      {/* Header */}
      <div className="hero-header">
        <div>
          <h1 className="hero-title">
            {readOnly ? workload.name || "Saved Cloud Scenario" : "Model your workload on ABES Cloud"}
          </h1>
          <p className="hero-desc">
            {readOnly
              ? "Shared CloudWise report with live recalculation from the ABES Cloud rate card."
              : "Enter users, a 24-hour traffic curve, and constraints to get a service-model pick, monthly cost comparison, elasticity simulation, and break-even forecast."}
          </p>
        </div>

        <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {!readOnly && (
            <button
              type="button"
              id="btn-save-scenario"
              className="btn btn-primary"
              onClick={handleSaveScenario}
              disabled={saving}
            >
              <Bookmark size={15} />
              {saving ? "Saving..." : "Save & get link"}
            </button>
          )}
          <button
            type="button"
            id="btn-export-pdf"
            className="btn"
            onClick={() =>
              exportScenarioPdf(
                workload.name || "CloudWise Scenario",
                workload,
                estimate,
                savedLink ? `${window.location.origin}${savedLink}` : undefined
              )
            }
          >
            <FileDown size={15} />
            Export PDF
          </button>
          {scenarioId && (
            <Link href={`/compare?left=${scenarioId}`} className="btn">
              <GitCompare size={15} />
              Compare
            </Link>
          )}
        </div>
      </div>

      {/* Save status feedback */}
      {saveError && (
        <div className="alert alert-error">
          <span>{saveError}</span>
        </div>
      )}
      {savedLink && !readOnly && (
        <div className="alert alert-success">
          <span>
            Saved to cloud database! Shareable link:{" "}
            <Link href={savedLink} className="mono" style={{ textDecoration: "underline", fontWeight: 700 }}>
              {savedLink}
            </Link>
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={handleCopyLink}>
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? "Copied" : "Copy URL"}
            </button>
            <Link href={savedLink} className="btn btn-sm btn-primary">
              Open
            </Link>
          </div>
        </div>
      )}

      {/* Template quick strip */}
      {!readOnly && (
        <div className="preset-strip" role="group" aria-label="Workload templates">
          {WORKLOAD_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              id={`preset-${preset.id}`}
              className={`preset-btn ${activePreset === preset.id ? "active" : ""}`}
              onClick={() => applyPreset(preset.id)}
              title={preset.description}
            >
              <Sparkles size={13} />
              {preset.title}
            </button>
          ))}
        </div>
      )}

      {/* Main workspace grid */}
      <div className="workspace-grid">
        {/* Left: Workload Form */}
        <section className="card stack-md" aria-label="Workload inputs">
          <div>
            <h2 className="section-title">Workload Inputs</h2>
            <p className="section-sub">
              Target {SYSTEM_PARAMETERS.targetUtilisation * 100}% util · min{" "}
              {SYSTEM_PARAMETERS.minimumInstances} inst · {SYSTEM_PARAMETERS.scaleUpDelayHours}h scale-up delay
            </p>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="input-name">
              Scenario name
            </label>
            <input
              id="input-name"
              className="input"
              type="text"
              disabled={readOnly}
              value={workload.name || ""}
              onChange={(e) => setWorkload((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. ABES Incubation App"
            />
          </div>

          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="input-users">
                Users (seats)
              </label>
              <input
                id="input-users"
                className="input mono"
                type="number"
                min={0}
                max={1000000}
                disabled={readOnly}
                value={workload.users}
                onChange={(e) =>
                  setWorkload((prev) => ({ ...prev, users: Math.max(0, Number(e.target.value) || 0) }))
                }
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="input-vm-size">
                IaaS VM size
              </label>
              <select
                id="input-vm-size"
                className="select"
                disabled={readOnly}
                value={workload.vmSize ?? "auto"}
                onChange={(e) =>
                  setWorkload((prev) => ({ ...prev, vmSize: e.target.value as VmSelection }))
                }
              >
                <option value="auto">Auto (cheapest)</option>
                <option value="small">Small (₹4/hr · 100 req/s)</option>
                <option value="medium">Medium (₹8/hr · 200 req/s)</option>
                <option value="large">Large (₹16/hr · 400 req/s)</option>
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label className="field-label" htmlFor="input-storage">
                Storage (GB)
              </label>
              <input
                id="input-storage"
                className="input mono"
                type="number"
                min={0}
                disabled={readOnly}
                value={workload.storageGb}
                onChange={(e) =>
                  setWorkload((prev) => ({ ...prev, storageGb: Math.max(0, Number(e.target.value) || 0) }))
                }
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="input-transfer">
                Data out (GB/mo)
              </label>
              <input
                id="input-transfer"
                className="input mono"
                type="number"
                min={0}
                disabled={readOnly}
                value={workload.dataOutGb}
                onChange={(e) =>
                  setWorkload((prev) => ({ ...prev, dataOutGb: Math.max(0, Number(e.target.value) || 0) }))
                }
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="input-context">
              Workload context
            </label>
            <select
              id="input-context"
              className="select"
              disabled={readOnly}
              value={workload.context ?? "startup"}
              onChange={(e) =>
                setWorkload((prev) => ({ ...prev, context: e.target.value as WorkloadContext }))
              }
            >
              <option value="startup">Startup / Commercial (Public default)</option>
              <option value="education">College / Shared Institution (Community)</option>
              <option value="enterprise">Enterprise / Regulated</option>
            </select>
          </div>

          <label className="toggle-row" htmlFor="toggle-os">
            <span>
              <span className="toggle-title">OS-level control needed</span>
              <span className="toggle-desc">Root access, custom kernel or drivers</span>
            </span>
            <input
              id="toggle-os"
              type="checkbox"
              className="switch"
              disabled={readOnly}
              checked={workload.osControlNeeded}
              onChange={(e) =>
                setWorkload((prev) => ({ ...prev, osControlNeeded: e.target.checked }))
              }
            />
          </label>

          <label className="toggle-row" htmlFor="toggle-campus">
            <span>
              <span className="toggle-title">Data must stay on campus</span>
              <span className="toggle-desc">Strict local residency or compliance rule</span>
            </span>
            <input
              id="toggle-campus"
              type="checkbox"
              className="switch"
              disabled={readOnly}
              checked={workload.dataOnCampus}
              onChange={(e) =>
                setWorkload((prev) => ({ ...prev, dataOnCampus: e.target.checked }))
              }
            />
          </label>

          {/* 24-hour curve editor */}
          <div className="field">
            <div className="field-label">
              <span>24-hour traffic curve (req/s)</span>
              <span className="mono" style={{ fontSize: "0.72rem", color: "var(--primary-text)" }}>
                Peak {estimate.workloadSummary.peakRps} @ {String(estimate.workloadSummary.peakHour).padStart(2, "0")}:00
              </span>
            </div>

            {/* Compact sparkline bar visualization */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(24, minmax(0, 1fr))",
                alignItems: "end",
                gap: 2,
                height: 44,
                padding: "4px 6px",
                background: "var(--bg)",
                border: "1px solid var(--border)",
                borderRadius: 8,
                marginBottom: 8,
              }}
              aria-hidden="true"
            >
              {workload.trafficCurve.map((val, idx) => (
                <div
                  key={idx}
                  style={{
                    height: `${Math.max(8, (val / maxCurveValue) * 100)}%`,
                    borderRadius: 2,
                    background:
                      idx === estimate.workloadSummary.peakHour ? "#d97706" : "#0b6e75",
                    opacity: 0.85,
                  }}
                />
              ))}
            </div>

            <div className="curve-grid">
              {workload.trafficCurve.map((val, idx) => (
                <div className="curve-cell" key={idx}>
                  <label htmlFor={`hr-${idx}`}>{String(idx).padStart(2, "0")}h</label>
                  <input
                    id={`hr-${idx}`}
                    className="mono"
                    type="number"
                    min={0}
                    max={100000}
                    disabled={readOnly}
                    value={val}
                    onChange={(e) => updateHour(idx, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Results */}
        <div className="stack-lg">
          {/* Recommendation Banner */}
          <section className="rec-banner" aria-label="Recommendation">
            <div className="rec-badges">
              <div className="rec-stat primary">
                <div className="rec-stat-label">Recommended Service</div>
                <div className="rec-stat-value">{estimate.recommendation.serviceModel}</div>
                <div className="rec-stat-meta">Rule {estimate.recommendation.serviceRuleId}</div>
              </div>
              <div className="rec-stat">
                <div className="rec-stat-label">Recommended Deployment</div>
                <div className="rec-stat-value">{estimate.recommendation.deploymentModel}</div>
                <div className="rec-stat-meta">Rule {estimate.recommendation.deploymentRuleId}</div>
              </div>
              <div className="rec-stat">
                <div className="rec-stat-label">Lowest Monthly Cost</div>
                <div className="rec-stat-value mono">
                  {formatInr(estimate.recommendation.cheapestMonthlyTotal)}
                </div>
                <div className="rec-stat-meta">{estimate.recommendation.cheapestOptionLabel}</div>
              </div>
            </div>

            <div style={{ fontSize: "0.86rem", color: "var(--ink-secondary)", lineHeight: 1.55 }}>
              <p style={{ margin: "0 0 6px" }}>
                <strong style={{ color: "var(--ink)" }}>Service model:</strong>{" "}
                {estimate.recommendation.serviceReason}
              </p>
              <p style={{ margin: 0 }}>
                <strong style={{ color: "var(--ink)" }}>Deployment model:</strong>{" "}
                {estimate.recommendation.deploymentReason}{" "}
                <Link
                  href="/how-we-decide"
                  style={{ color: "var(--primary)", fontWeight: 600, textDecoration: "underline" }}
                >
                  See all rules →
                </Link>
              </p>
            </div>

            {estimate.recommendation.advisorNotes.length > 0 && (
              <div className="note-list">
                {estimate.recommendation.advisorNotes.map((note, idx) => {
                  const isWarn = note.toLowerCase().includes("warning");
                  return (
                    <div key={idx} className={`note-item ${isWarn ? "warn" : ""}`}>
                      {isWarn ? <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} /> : <TrendingDown size={15} style={{ flexShrink: 0, marginTop: 2 }} />}
                      <span>{note}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Monthly Cost Comparison */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="section-title">Monthly Cost Comparison (30 days / 720 hrs)</h2>
                <p className="section-sub">
                  Compute, storage (₹2/GB-mo), and data transfer out (₹5/GB) shown separately.
                </p>
              </div>
              <span className="badge badge-primary mono">
                VM: {estimate.parameters.selectedVmSize.toUpperCase()}
              </span>
            </div>

            <CostBreakdownChart options={costOptions} />

            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Option</th>
                    <th className="num">Compute / HW</th>
                    <th className="num">Storage</th>
                    <th className="num">Data Out</th>
                    <th className="num">Monthly Total</th>
                  </tr>
                </thead>
                <tbody>
                  {costOptions.map((opt) => {
                    const isCheapest = opt.id === estimate.recommendation.cheapestOptionId;
                    return (
                      <tr key={opt.id} className={isCheapest ? "row-highlight" : undefined}>
                        <td>
                          <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            {opt.label}
                            {isCheapest && <span className="badge badge-success">Lowest</span>}
                          </div>
                          <div style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                            {opt.subtitle}
                          </div>
                        </td>
                        <td className="num mono">
                          {formatInr(opt.computeMonthly)}
                          {opt.id === "onPremise" && (
                            <div style={{ fontSize: "0.7rem", color: "var(--ink-muted)" }}>
                              HW {formatInr(opt.hardwareMonthly || 0)} + Power {formatInr(opt.upkeepMonthly || 0)}
                            </div>
                          )}
                        </td>
                        <td className="num mono">
                          {formatInr(opt.storageMonthly)}
                          {opt.id === "onPremise" && (
                            <div style={{ fontSize: "0.68rem", color: "var(--ink-muted)" }}>local disk</div>
                          )}
                        </td>
                        <td className="num mono">
                          {formatInr(opt.transferMonthly)}
                          {opt.id === "onPremise" && (
                            <div style={{ fontSize: "0.68rem", color: "var(--ink-muted)" }}>campus LAN</div>
                          )}
                        </td>
                        <td className="num mono" style={{ fontWeight: 800 }}>
                          {formatInr(opt.totalMonthly)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Elasticity Simulator */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="section-title">24-Hour Elasticity Simulator</h2>
                <p className="section-sub">
                  Needed instances vs fixed peak provisioning and active instances with a{" "}
                  {SYSTEM_PARAMETERS.scaleUpDelayHours}-hour scale-up delay.
                </p>
              </div>
              <div className="tabs" role="tablist" aria-label="Elasticity platform">
                <button
                  type="button"
                  role="tab"
                  aria-selected={elasticPlatform === "iaas"}
                  className={`tab-btn ${elasticPlatform === "iaas" ? "active" : ""}`}
                  onClick={() => setElasticPlatform("iaas")}
                >
                  {estimate.elasticity.iaas.platformLabel.replace("IaaS ", "")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={elasticPlatform === "paas"}
                  className={`tab-btn ${elasticPlatform === "paas" ? "active" : ""}`}
                  onClick={() => setElasticPlatform("paas")}
                >
                  PaaS (150 req/s)
                </button>
              </div>
            </div>

            <div className="grid-4" style={{ marginBottom: 16 }}>
              <div className="kpi-box">
                <div className="kpi-label">Over-Provisioning Waste</div>
                <div className="kpi-val primary mono">
                  {activeElasticity.overProvisioningWastePct}%
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Saved by Scaling / mo</div>
                <div className="kpi-val success mono">
                  {formatInr(activeElasticity.monthlyMoneySaved)}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Peak vs Elastic Inst-Hrs/d</div>
                <div className="kpi-val mono">
                  {activeElasticity.fixedInstanceHoursPerDay} vs {activeElasticity.elasticInstanceHoursPerDay}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">SLA Breach Hours</div>
                <div className={`kpi-val mono ${activeElasticity.slaBreachCount > 0 ? "warn" : "success"}`}>
                  {activeElasticity.slaBreachCount} hr(s)
                </div>
              </div>
            </div>

            <ElasticityChart summary={activeElasticity} />

            {activeElasticity.slaBreachCount > 0 ? (
              <div className="table-wrap" style={{ marginTop: 14 }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Breach Hour</th>
                      <th className="num">Traffic (req/s)</th>
                      <th className="num">Needed</th>
                      <th className="num">Active</th>
                      <th className="num">Actual Util</th>
                      <th>Impact</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeElasticity.hourly
                      .filter((h) => h.isSlaBreach)
                      .map((h) => (
                        <tr key={h.hour} className="row-breach">
                          <td className="mono" style={{ fontWeight: 700 }}>{h.label}</td>
                          <td className="num mono">{h.rps}</td>
                          <td className="num mono">{h.needed}</td>
                          <td className="num mono">{h.active}</td>
                          <td className="num mono">{h.utilisationPct.toFixed(1)}%</td>
                          <td>
                            {h.isHardOverload ? (
                              <span className="badge badge-danger">Hard Overload (&gt;100%)</span>
                            ) : (
                              <span className="badge badge-warn">Above 70% Target</span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="alert alert-success" style={{ marginTop: 12 }}>
                <span>Zero SLA breach hours on this curve with {activeElasticity.scaleUpDelayHours}h scale-up delay.</span>
              </div>
            )}
          </section>

          {/* Bonus Features Row */}
          <div className="grid-2">
            {/* Mixed Plan Optimizer */}
            <section className="card">
              <div className="card-header">
                <div>
                  <span className="badge badge-indigo" style={{ marginBottom: 6 }}>Bonus · Optimizer</span>
                  <h2 className="section-title">Mixed Plan (Reserved + On-Demand)</h2>
                  <p className="section-sub">
                    Automatically finds the cheapest reserved base count for {estimate.mixedPlan.vmLabel}.
                  </p>
                </div>
              </div>

              <div className="kpi-box" style={{ marginBottom: 14 }}>
                <div className="kpi-label">Cheapest Mix</div>
                <div style={{ fontSize: "1.02rem", fontWeight: 800, marginTop: 2 }}>
                  {estimate.mixedPlan.optimalReserved} Reserved + On-Demand Burst ={" "}
                  <span className="mono" style={{ color: "var(--primary-text)" }}>
                    {formatInr(estimate.mixedPlan.totalMonthly)}/mo
                  </span>
                </div>
                <div style={{ fontSize: "0.76rem", color: "var(--ink-secondary)", marginTop: 3 }}>
                  Saves <strong className="mono">{formatInr(estimate.mixedPlan.savingsVsOnDemand)}</strong>/mo vs pure On-Demand ·{" "}
                  <strong className="mono">{formatInr(estimate.mixedPlan.savingsVsReserved)}</strong>/mo vs pure Reserved
                </div>
              </div>

              <MixedPlanChart mixedPlan={estimate.mixedPlan} />
            </section>

            {/* Break-Even Summary */}
            <section className="card">
              <div className="card-header">
                <div>
                  <span className="badge badge-indigo" style={{ marginBottom: 6 }}>Bonus · CapEx vs OpEx</span>
                  <h2 className="section-title">On-Premise Break-Even (48 mo)</h2>
                  <p className="section-sub">
                    {estimate.breakEven.onPremiseServers} server(s) · {formatInr(estimate.breakEven.onPremiseUpfront)} upfront +{" "}
                    {formatInr(estimate.breakEven.onPremiseMonthlyUpkeep)}/mo upkeep.
                  </p>
                </div>
              </div>

              <div className="grid-2" style={{ gap: 8, marginBottom: 12 }}>
                <div className="kpi-box">
                  <div className="kpi-label">vs On-Demand IaaS</div>
                  <div className="kpi-val mono" style={{ fontSize: "1rem" }}>
                    {estimate.breakEven.breakEvenMonthVs.onDemandIaas
                      ? `Month ${estimate.breakEven.breakEvenMonthVs.onDemandIaas}`
                      : "> 48 months"}
                  </div>
                </div>
                <div className="kpi-box">
                  <div className="kpi-label">vs Mixed IaaS</div>
                  <div className="kpi-val mono" style={{ fontSize: "1rem" }}>
                    {estimate.breakEven.breakEvenMonthVs.mixedIaas
                      ? `Month ${estimate.breakEven.breakEvenMonthVs.mixedIaas}`
                      : "> 48 months"}
                  </div>
                </div>
                <div className="kpi-box">
                  <div className="kpi-label">vs PaaS</div>
                  <div className="kpi-val mono" style={{ fontSize: "1rem" }}>
                    {estimate.breakEven.breakEvenMonthVs.paas
                      ? `Month ${estimate.breakEven.breakEvenMonthVs.paas}`
                      : "> 48 months"}
                  </div>
                </div>
                <div className="kpi-box">
                  <div className="kpi-label">vs SaaS</div>
                  <div className="kpi-val mono" style={{ fontSize: "1rem" }}>
                    {estimate.breakEven.breakEvenMonthVs.saas
                      ? `Month ${estimate.breakEven.breakEvenMonthVs.saas}`
                      : "> 48 months"}
                  </div>
                </div>
              </div>
              <p style={{ fontSize: "0.78rem", color: "var(--ink-muted)", margin: 0 }}>
                Full 48-month cumulative crossover chart shown below.
              </p>
            </section>
          </div>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="section-title">Cumulative Cost Trajectory (Months 1–48)</h2>
                <p className="section-sub">
                  Shows the exact month where on-premise upfront CapEx + power drops below each cloud option.
                </p>
              </div>
            </div>
            <BreakEvenChart breakEven={estimate.breakEven} />
          </section>

          {/* Collapsible REST API JSON preview */}
          <section className="card no-print">
            <div className="card-header" style={{ marginBottom: showApiJson ? 12 : 0 }}>
              <div>
                <h2 className="section-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Code2 size={18} />
                  REST API Preview (<span className="mono">POST /api/estimate</span>)
                </h2>
                <p className="section-sub">
                  Inspect the exact request payload sent to the stateless estimator endpoint.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowApiJson((v) => !v)}
              >
                {showApiJson ? "Hide JSON" : "Show JSON"}
              </button>
            </div>
            {showApiJson && (
              <pre className="code-block">
                {JSON.stringify(
                  {
                    endpoint: "POST /api/estimate",
                    request: workload,
                    responsePreview: {
                      recommendation: {
                        serviceModel: estimate.recommendation.serviceModel,
                        deploymentModel: estimate.recommendation.deploymentModel,
                        cheapestOptionLabel: estimate.recommendation.cheapestOptionLabel,
                        cheapestMonthlyTotal: estimate.recommendation.cheapestMonthlyTotal,
                      },
                      elasticitySummary: {
                        overProvisioningWastePct: activeElasticity.overProvisioningWastePct,
                        monthlyMoneySaved: activeElasticity.monthlyMoneySaved,
                        slaBreachHours: activeElasticity.slaBreachHours,
                      },
                    },
                  },
                  null,
                  2
                )}
              </pre>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
