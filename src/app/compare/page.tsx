"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { estimateWorkload, formatInr } from "@/lib/calculator";
import type { SavedScenario } from "@/lib/types";

function CompareContent() {
  const searchParams = useSearchParams();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [leftId, setLeftId] = useState<string>("");
  const [rightId, setRightId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/scenarios")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load saved scenarios.");
        const list: SavedScenario[] = data.scenarios || [];
        setScenarios(list);
        const initialLeft = searchParams.get("left") || list[0]?.id || "";
        const initialRight =
          searchParams.get("right") || list.find((s) => s.id !== initialLeft)?.id || list[0]?.id || "";
        setLeftId(initialLeft);
        setRightId(initialRight);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load scenarios."))
      .finally(() => setLoading(false));
  }, [searchParams]);

  const left = useMemo(() => scenarios.find((s) => s.id === leftId) || null, [scenarios, leftId]);
  const right = useMemo(() => scenarios.find((s) => s.id === rightId) || null, [scenarios, rightId]);

  const leftEst = useMemo(() => (left ? estimateWorkload(left.workload) : null), [left]);
  const rightEst = useMemo(() => (right ? estimateWorkload(right.workload) : null), [right]);

  const chartData = useMemo(() => {
    if (!leftEst || !rightEst || !left || !right) return [];
    const keys: Array<[keyof typeof leftEst.costs, string]> = [
      ["onDemandIaas", "On-Demand"],
      ["reservedIaas", "Reserved"],
      ["mixedIaas", "Mixed"],
      ["paas", "PaaS"],
      ["saas", "SaaS"],
      ["onPremise", "On-Prem"],
    ];
    return keys.map(([k, label]) => {
      const l = leftEst.costs[k] as { totalMonthly: number };
      const r = rightEst.costs[k] as { totalMonthly: number };
      return {
        option: label,
        [left.name]: Math.round(l.totalMonthly),
        [right.name]: Math.round(r.totalMonthly),
      };
    });
  }, [leftEst, rightEst, left, right]);

  const deltaMonthly =
    leftEst && rightEst
      ? rightEst.recommendation.cheapestMonthlyTotal - leftEst.recommendation.cheapestMonthlyTotal
      : 0;

  return (
    <div className="stack-lg">
      <div className="hero-header">
        <div>
          <h1 className="hero-title">Compare Saved Scenarios</h1>
          <p className="hero-desc">
            Select any two scenarios stored in Neon Postgres to compare recommended models, costs, elasticity waste, and break-even timelines side by side.
          </p>
        </div>
        <Link href="/scenarios" className="btn">
          Browse scenarios
        </Link>
      </div>

      {error && (
        <div className="alert alert-warn">
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card">Loading saved scenarios...</div>
      ) : scenarios.length < 2 ? (
        <div className="card" style={{ textAlign: "center", padding: 40 }}>
          <h2 className="section-title">Save at least two scenarios to compare</h2>
          <p className="section-sub" style={{ marginBottom: 16 }}>
            Right now there {scenarios.length === 1 ? "is 1 saved scenario" : "are 0 saved scenarios"} in the database.
          </p>
          <Link href="/" className="btn btn-primary">
            Create scenarios in Advisor
          </Link>
        </div>
      ) : (
        <>
          <div className="card grid-2">
            <div className="field">
              <label className="field-label" htmlFor="compare-left">
                Scenario A (Baseline)
              </label>
              <select
                id="compare-left"
                className="select"
                value={leftId}
                onChange={(e) => setLeftId(e.target.value)}
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="compare-right">
                Scenario B (Comparison)
              </label>
              <select
                id="compare-right"
                className="select"
                value={rightId}
                onChange={(e) => setRightId(e.target.value)}
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {left && right && leftEst && rightEst && (
            <>
              <div className="alert alert-success">
                <span>
                  {deltaMonthly === 0
                    ? "Both scenarios have the same lowest monthly total."
                    : deltaMonthly > 0
                    ? `${left.name} is ${formatInr(deltaMonthly)}/mo cheaper at its lowest option than ${right.name}.`
                    : `${right.name} is ${formatInr(Math.abs(deltaMonthly))}/mo cheaper at its lowest option than ${left.name}.`}
                </span>
              </div>

              <section className="card">
                <h2 className="section-title" style={{ marginBottom: 12 }}>
                  Monthly Total Comparison (₹)
                </h2>
                <div className="chart-box">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="option" tick={{ fontSize: 12, fill: "#475569" }} />
                      <YAxis
                        tickFormatter={(v: number) =>
                          v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`
                        }
                        tick={{ fontSize: 12, fill: "#475569" }}
                      />
                      <Tooltip formatter={(val: number) => formatInr(val)} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey={left.name} fill="#0b6e75" radius={[5, 5, 0, 0]} />
                      <Bar dataKey={right.name} fill="#1e40af" radius={[5, 5, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="card table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>{left.name}</th>
                      <th>{right.name}</th>
                      <th className="num">Delta (B − A)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Recommended Service</strong></td>
                      <td><span className="badge badge-primary">{leftEst.recommendation.serviceModel}</span></td>
                      <td><span className="badge badge-primary">{rightEst.recommendation.serviceModel}</span></td>
                      <td className="num">{leftEst.recommendation.serviceModel === rightEst.recommendation.serviceModel ? "Same" : "Changed"}</td>
                    </tr>
                    <tr>
                      <td><strong>Recommended Deployment</strong></td>
                      <td><span className="badge badge-indigo">{leftEst.recommendation.deploymentModel}</span></td>
                      <td><span className="badge badge-indigo">{rightEst.recommendation.deploymentModel}</span></td>
                      <td className="num">{leftEst.recommendation.deploymentModel === rightEst.recommendation.deploymentModel ? "Same" : "Changed"}</td>
                    </tr>
                    <tr>
                      <td><strong>Users</strong></td>
                      <td className="mono">{left.workload.users}</td>
                      <td className="mono">{right.workload.users}</td>
                      <td className="num mono">{right.workload.users - left.workload.users}</td>
                    </tr>
                    <tr>
                      <td><strong>Peak RPS</strong></td>
                      <td className="mono">{leftEst.workloadSummary.peakRps} req/s</td>
                      <td className="mono">{rightEst.workloadSummary.peakRps} req/s</td>
                      <td className="num mono">{(rightEst.workloadSummary.peakRps - leftEst.workloadSummary.peakRps).toFixed(1)}</td>
                    </tr>
                    <tr>
                      <td><strong>On-Demand IaaS / mo</strong></td>
                      <td className="mono">{formatInr(leftEst.costs.onDemandIaas.totalMonthly)}</td>
                      <td className="mono">{formatInr(rightEst.costs.onDemandIaas.totalMonthly)}</td>
                      <td className="num mono">{formatInr(rightEst.costs.onDemandIaas.totalMonthly - leftEst.costs.onDemandIaas.totalMonthly)}</td>
                    </tr>
                    <tr>
                      <td><strong>Reserved IaaS / mo</strong></td>
                      <td className="mono">{formatInr(leftEst.costs.reservedIaas.totalMonthly)}</td>
                      <td className="mono">{formatInr(rightEst.costs.reservedIaas.totalMonthly)}</td>
                      <td className="num mono">{formatInr(rightEst.costs.reservedIaas.totalMonthly - leftEst.costs.reservedIaas.totalMonthly)}</td>
                    </tr>
                    <tr>
                      <td><strong>Mixed Plan / mo</strong></td>
                      <td className="mono">{formatInr(leftEst.costs.mixedIaas.totalMonthly)}</td>
                      <td className="mono">{formatInr(rightEst.costs.mixedIaas.totalMonthly)}</td>
                      <td className="num mono">{formatInr(rightEst.costs.mixedIaas.totalMonthly - leftEst.costs.mixedIaas.totalMonthly)}</td>
                    </tr>
                    <tr>
                      <td><strong>PaaS / mo</strong></td>
                      <td className="mono">{formatInr(leftEst.costs.paas.totalMonthly)}</td>
                      <td className="mono">{formatInr(rightEst.costs.paas.totalMonthly)}</td>
                      <td className="num mono">{formatInr(rightEst.costs.paas.totalMonthly - leftEst.costs.paas.totalMonthly)}</td>
                    </tr>
                    <tr>
                      <td><strong>SaaS / mo</strong></td>
                      <td className="mono">{formatInr(leftEst.costs.saas.totalMonthly)}</td>
                      <td className="mono">{formatInr(rightEst.costs.saas.totalMonthly)}</td>
                      <td className="num mono">{formatInr(rightEst.costs.saas.totalMonthly - leftEst.costs.saas.totalMonthly)}</td>
                    </tr>
                    <tr>
                      <td><strong>On-Premise / mo (amortized)</strong></td>
                      <td className="mono">{formatInr(leftEst.costs.onPremise.totalMonthly)}</td>
                      <td className="mono">{formatInr(rightEst.costs.onPremise.totalMonthly)}</td>
                      <td className="num mono">{formatInr(rightEst.costs.onPremise.totalMonthly - leftEst.costs.onPremise.totalMonthly)}</td>
                    </tr>
                    <tr>
                      <td><strong>Over-provisioning Waste</strong></td>
                      <td className="mono">{leftEst.elasticity.iaas.overProvisioningWastePct}%</td>
                      <td className="mono">{rightEst.elasticity.iaas.overProvisioningWastePct}%</td>
                      <td className="num mono">
                        {(rightEst.elasticity.iaas.overProvisioningWastePct - leftEst.elasticity.iaas.overProvisioningWastePct).toFixed(2)}%
                      </td>
                    </tr>
                    <tr>
                      <td><strong>SLA Breach Hours (IaaS)</strong></td>
                      <td className="mono">{leftEst.elasticity.iaas.slaBreachCount} hr(s)</td>
                      <td className="mono">{rightEst.elasticity.iaas.slaBreachCount} hr(s)</td>
                      <td className="num mono">
                        {rightEst.elasticity.iaas.slaBreachCount - leftEst.elasticity.iaas.slaBreachCount}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="card">Loading comparison tool...</div>}>
      <CompareContent />
    </Suspense>
  );
}
