"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  BreakEvenResult,
  CostOptionBreakdown,
  ElasticitySummary,
  MixedPlanResult,
} from "@/lib/types";

function compactInr(value: number): string {
  if (Math.abs(value) >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (Math.abs(value) >= 1000) return `₹${(value / 1000).toFixed(0)}k`;
  return `₹${Math.round(value)}`;
}

function fullInr(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

export function CostBreakdownChart({ options }: { options: CostOptionBreakdown[] }) {
  const data = options.map((o) => ({
    name: o.label
      .replace("On-Demand IaaS", "On-Demand")
      .replace("Reserved IaaS", "Reserved")
      .replace("Mixed IaaS", "Mixed")
      .replace("PaaS App Platform", "PaaS")
      .replace("SaaS Subscription", "SaaS")
      .replace("On-Premise Server", "On-Prem")
      .replace(/\s*\([^)]*\)/, ""),
    Compute: Math.round(o.computeMonthly),
    Storage: Math.round(o.storageMonthly),
    Transfer: Math.round(o.transferMonthly),
  }));

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} axisLine={{ stroke: "#cbd5e1" }} />
          <YAxis tickFormatter={compactInr} tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={(val: number) => fullInr(val)}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #dde3ea",
              boxShadow: "0 8px 20px -6px rgba(15,23,42,0.12)",
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          <Bar dataKey="Compute" stackId="a" fill="#0b6e75" isAnimationActive={false} />
          <Bar dataKey="Storage" stackId="a" fill="#3b82f6" isAnimationActive={false} />
          <Bar dataKey="Transfer" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ElasticityChart({ summary }: { summary: ElasticitySummary }) {
  const breaches = summary.hourly.filter((h) => h.isSlaBreach);

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={summary.hourly} margin={{ top: 12, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="label" interval={2} tick={{ fontSize: 11, fill: "#475569" }} axisLine={{ stroke: "#cbd5e1" }} />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 12, fill: "#475569" }}
            axisLine={false}
            tickLine={false}
            label={{ value: "Instances", angle: -90, position: "insideLeft", style: { fontSize: 11, fill: "#64748b" } }}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #dde3ea",
              boxShadow: "0 8px 20px -6px rgba(15,23,42,0.12)",
              fontSize: 12,
            }}
            formatter={(val: number, name: string) => {
              if (name === "rps") return [`${val} req/s`, "Traffic"];
              return [val, name];
            }}
            labelFormatter={(label, payload) => {
              const item = payload?.[0]?.payload;
              if (!item) return label;
              return `${label} · ${item.rps} req/s (${item.utilisationPct}% util)${item.isSlaBreach ? " · SLA BREACH" : ""}`;
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          <Line
            type="stepAfter"
            dataKey="fixedPeak"
            name="Fixed Peak Provisioning"
            stroke="#94a3b8"
            strokeDasharray="6 4"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="stepAfter"
            dataKey="needed"
            name="Instances Needed (70% target)"
            stroke="#0b6e75"
            strokeWidth={2.5}
            dot={{ r: 2.5 }}
            isAnimationActive={false}
          />
          <Line
            type="stepAfter"
            dataKey="active"
            name={`Active Instances (${summary.scaleUpDelayHours}h delay)`}
            stroke="#1e40af"
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          {breaches.map((b) => (
            <ReferenceDot
              key={b.hour}
              x={b.label}
              y={b.active}
              r={5.5}
              fill="#d97706"
              stroke="#ffffff"
              strokeWidth={2}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MixedPlanChart({ mixedPlan }: { mixedPlan: MixedPlanResult }) {
  return (
    <div className="chart-box-sm">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={mixedPlan.curve} margin={{ top: 10, right: 16, left: 6, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="reservedCount"
            tick={{ fontSize: 12, fill: "#475569" }}
            label={{ value: "Reserved base instances", position: "insideBottom", offset: -4, style: { fontSize: 11, fill: "#64748b" } }}
          />
          <YAxis tickFormatter={compactInr} tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={(val: number, name: string) => [fullInr(val), name]}
            labelFormatter={(v) => `${v} Reserved + On-Demand peak`}
            contentStyle={{ borderRadius: 10, border: "1px solid #dde3ea", fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
          <Bar dataKey="reservedMonthly" name="Reserved Base" stackId="m" fill="#1e40af" isAnimationActive={false} />
          <Bar dataKey="onDemandBurstMonthly" name="On-Demand Burst" stackId="m" fill="#0b6e75" radius={[5, 5, 0, 0]} isAnimationActive={false} />
          <ReferenceLine
            x={mixedPlan.optimalReserved}
            stroke="#d97706"
            strokeWidth={2}
            strokeDasharray="4 3"
            label={{ value: "Best", position: "top", fill: "#b45309", fontSize: 11, fontWeight: 700 }}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BreakEvenChart({ breakEven }: { breakEven: BreakEvenResult }) {
  const breakEvenMonth = breakEven.breakEvenMonthVs.onDemandIaas;

  return (
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={breakEven.months} margin={{ top: 12, right: 18, left: 6, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 11, fill: "#475569" }}
            label={{ value: "Month", position: "insideBottom", offset: -4, style: { fontSize: 11, fill: "#64748b" } }}
          />
          <YAxis tickFormatter={compactInr} tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={(val: number, name: string) => [fullInr(val), name]}
            labelFormatter={(m) => `Cumulative spend — Month ${m}`}
            contentStyle={{ borderRadius: 10, border: "1px solid #dde3ea", fontSize: 12 }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
          <Line type="monotone" dataKey="onPremiseCumulative" name="On-Premise (CapEx + upkeep)" stroke="#dc2626" strokeWidth={2.5} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="onDemandIaasCumulative" name="On-Demand IaaS" stroke="#0b6e75" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="mixedIaasCumulative" name="Mixed IaaS" stroke="#1e40af" strokeWidth={2} strokeDasharray="5 3" dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="paasCumulative" name="PaaS" stroke="#d97706" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line type="monotone" dataKey="saasCumulative" name="SaaS" stroke="#64748b" strokeWidth={1.8} strokeDasharray="3 3" dot={false} isAnimationActive={false} />
          {breakEvenMonth !== null && (
            <ReferenceLine
              x={breakEvenMonth}
              stroke="#dc2626"
              strokeDasharray="4 4"
              label={{ value: `BE: M${breakEvenMonth}`, position: "top", fill: "#b91c1c", fontSize: 11, fontWeight: 700 }}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
