import { RATE_CARD, SYSTEM_PARAMETERS } from "@/lib/config";
import { CLOUD_CONCEPT_NOTES, RECOMMENDATION_RULES } from "@/lib/rules";

export default function HowWeDecidePage() {
  const serviceRules = RECOMMENDATION_RULES.filter((r) => r.category === "Service Model");
  const deployRules = RECOMMENDATION_RULES.filter((r) => r.category === "Deployment Model");

  return (
    <div className="stack-lg">
      <div className="hero-header">
        <div>
          <h1 className="hero-title">How We Decide</h1>
          <p className="hero-desc">
            Every recommendation rule, sizing formula, system parameter, and ABES Cloud rate card price — rendered directly from the same source files (<span className="mono">src/lib/rules.ts</span> and <span className="mono">src/lib/config.ts</span>) used by the engine.
          </p>
        </div>
      </div>

      {/* Sizing Formula + System Parameters */}
      <div className="grid-2">
        <section className="card">
          <h2 className="section-title">System Parameters</h2>
          <p className="section-sub" style={{ marginBottom: 14 }}>
            Stored in a single config file: <span className="mono">src/lib/config.ts</span>
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Parameter</th>
                  <th className="num">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Target utilisation per instance</td>
                  <td className="num mono">{SYSTEM_PARAMETERS.targetUtilisation * 100}%</td>
                </tr>
                <tr>
                  <td>Minimum instances at every hour</td>
                  <td className="num mono">{SYSTEM_PARAMETERS.minimumInstances}</td>
                </tr>
                <tr>
                  <td>Scale-up delay</td>
                  <td className="num mono">{SYSTEM_PARAMETERS.scaleUpDelayHours} hour(s)</td>
                </tr>
                <tr>
                  <td>Billing month</td>
                  <td className="num mono">{SYSTEM_PARAMETERS.daysPerMonth} days ({SYSTEM_PARAMETERS.hoursPerMonth} hrs)</td>
                </tr>
                <tr>
                  <td>On-premise amortization window</td>
                  <td className="num mono">{SYSTEM_PARAMETERS.onPremiseAmortizationMonths} months</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="note-item" style={{ marginTop: 14 }}>
            <span className="mono" style={{ fontSize: "0.78rem" }}>
              instances(h) = max(minInstances, ceil(rps(h) / (capacity × targetUtilisation)))
            </span>
          </div>
        </section>

        <section className="card">
          <h2 className="section-title">ABES Cloud Rate Card (Simulated)</h2>
          <p className="section-sub" style={{ marginBottom: 14 }}>
            Fictional provider — all figures are simulated; zero real billing.
          </p>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Option</th>
                  <th className="num">Price</th>
                  <th className="num">Capacity</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>IaaS VM Small (2 vCPU, 4 GB)</td>
                  <td className="num mono">₹{RATE_CARD.iaasVms.small.hourlyRate}/hr</td>
                  <td className="num mono">{RATE_CARD.iaasVms.small.capacityRps} req/s</td>
                </tr>
                <tr>
                  <td>IaaS VM Medium (4 vCPU, 8 GB)</td>
                  <td className="num mono">₹{RATE_CARD.iaasVms.medium.hourlyRate}/hr</td>
                  <td className="num mono">{RATE_CARD.iaasVms.medium.capacityRps} req/s</td>
                </tr>
                <tr>
                  <td>IaaS VM Large (8 vCPU, 16 GB)</td>
                  <td className="num mono">₹{RATE_CARD.iaasVms.large.hourlyRate}/hr</td>
                  <td className="num mono">{RATE_CARD.iaasVms.large.capacityRps} req/s</td>
                </tr>
                <tr>
                  <td>Reserved IaaS (any size)</td>
                  <td className="num mono">{RATE_CARD.reservedDiscountRate * 100}% off × 720h</td>
                  <td className="num">Same</td>
                </tr>
                <tr>
                  <td>PaaS app instance</td>
                  <td className="num mono">₹{RATE_CARD.paas.hourlyRate}/hr</td>
                  <td className="num mono">{RATE_CARD.paas.capacityRps} req/s</td>
                </tr>
                <tr>
                  <td>SaaS subscription</td>
                  <td className="num mono">₹{RATE_CARD.saas.monthlyPerUser}/user/mo</td>
                  <td className="num">Unlimited</td>
                </tr>
                <tr>
                  <td>On-premise (= VM Large)</td>
                  <td className="num mono">₹2,40,000 / 36m + ₹3,000/m</td>
                  <td className="num mono">{RATE_CARD.onPremise.capacityRps} req/s</td>
                </tr>
                <tr>
                  <td>Storage</td>
                  <td className="num mono">₹{RATE_CARD.storagePerGbMonth}/GB-mo</td>
                  <td className="num">–</td>
                </tr>
                <tr>
                  <td>Data transfer out</td>
                  <td className="num mono">₹{RATE_CARD.dataTransferOutPerGb}/GB</td>
                  <td className="num">–</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Service Model Rules */}
      <section className="card">
        <h2 className="section-title">Service Model Rules (Evaluated Top to Bottom)</h2>
        <p className="section-sub" style={{ marginBottom: 14 }}>
          First matching rule selects IaaS, PaaS, or SaaS.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Condition</th>
                <th>Output</th>
                <th>Rationale</th>
              </tr>
            </thead>
            <tbody>
              {serviceRules.map((rule) => (
                <tr key={rule.id}>
                  <td className="mono" style={{ fontWeight: 700 }}>{rule.id}</td>
                  <td>{rule.condition}</td>
                  <td><span className="badge badge-primary">{rule.outcome}</span></td>
                  <td style={{ color: "var(--ink-secondary)" }}>{rule.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Deployment Model Rules */}
      <section className="card">
        <h2 className="section-title">Deployment Model Rules (Evaluated Top to Bottom)</h2>
        <p className="section-sub" style={{ marginBottom: 14 }}>
          First matching rule selects Private, Hybrid, Community, or Public cloud.
        </p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Condition</th>
                <th>Output</th>
                <th>Rationale</th>
              </tr>
            </thead>
            <tbody>
              {deployRules.map((rule) => (
                <tr key={rule.id}>
                  <td className="mono" style={{ fontWeight: 700 }}>{rule.id}</td>
                  <td>{rule.condition}</td>
                  <td><span className="badge badge-indigo">{rule.outcome}</span></td>
                  <td style={{ color: "var(--ink-secondary)" }}>{rule.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Core Cloud Concepts */}
      <section className="card">
        <h2 className="section-title" style={{ marginBottom: 12 }}>
          Cloud Concepts Demonstrated (Units 1–3)
        </h2>
        <div className="grid-2">
          {CLOUD_CONCEPT_NOTES.map((item) => (
            <div key={item.title} className="kpi-box">
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{item.title}</div>
              <div style={{ fontSize: "0.83rem", color: "var(--ink-secondary)" }}>{item.detail}</div>
            </div>
          ))}
        </div>
      </section>

      {/* REST API quick reference */}
      <section className="card stack-md">
        <div>
          <h2 className="section-title">REST API Quick Reference</h2>
          <p className="section-sub">Stateless JSON endpoints served by Vercel Serverless Functions.</p>
        </div>
        <pre className="code-block">{`# Health check (mandatory)
GET  /health
->   { "roll_no": "...", "problem": 2, "commit": "a1b2c3d" }

# Cost & elasticity estimator
POST /api/estimate
Content-Type: application/json
{
  "name": "CampusBite",
  "users": 250,
  "trafficCurve": [30,18,12,8,8,14,28,48,72,95,130,260,420,380,175,110,95,145,295,490,460,310,145,68],
  "storageGb": 220,
  "dataOutGb": 850,
  "osControlNeeded": false,
  "dataOnCampus": false,
  "context": "startup",
  "vmSize": "auto"
}`}</pre>
      </section>
    </div>
  );
}
