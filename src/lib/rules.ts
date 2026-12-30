import type { DeploymentModel, ServiceModel } from "./types";

export interface DecisionRule {
  id: string;
  category: "Service Model" | "Deployment Model";
  priority: number;
  condition: string;
  outcome: ServiceModel | DeploymentModel;
  rationale: string;
}

/**
 * Single source of truth for both the recommendation engine and the "How we decide" page.
 * Rules are evaluated top-to-bottom within each category; the first match wins.
 */
export const RECOMMENDATION_RULES: DecisionRule[] = [
  {
    id: "S1",
    category: "Service Model",
    priority: 1,
    condition: "OS-level control is required (custom kernel, drivers, runtime, or full VM access).",
    outcome: "IaaS",
    rationale:
      "PaaS and SaaS hide the operating system. Only IaaS gives root/OS access to configure system packages, networking, and VM images.",
  },
  {
    id: "S2",
    category: "Service Model",
    priority: 2,
    condition: "No OS control needed, data does not have to stay on campus, and SaaS is cheaper than both PaaS and IaaS (with active users > 0).",
    outcome: "SaaS",
    rationale:
      "When a turnkey per-user subscription costs less than running your own compute stack, SaaS removes infrastructure maintenance entirely.",
  },
  {
    id: "S3",
    category: "Service Model",
    priority: 3,
    condition: "No OS control needed, and the workload is either custom/campus-bound or cheaper on PaaS/IaaS than per-user SaaS.",
    outcome: "PaaS",
    rationale:
      "PaaS lets a startup team ship application code quickly while the platform handles patching, load balancing, and instance scaling.",
  },
  {
    id: "D1",
    category: "Deployment Model",
    priority: 1,
    condition: "Data must stay on campus AND traffic is steady (burstiness peak ÷ avg < 2.0) or requires strict OS control.",
    outcome: "Private",
    rationale:
      "Dedicated on-campus/private infrastructure enforces data residency and compliance without paying public-cloud burst overhead for predictable load.",
  },
  {
    id: "D2",
    category: "Deployment Model",
    priority: 2,
    condition: "Data must stay on campus AND traffic is spiky (burstiness peak ÷ avg ≥ 2.0).",
    outcome: "Hybrid",
    rationale:
      "Keep sensitive datasets on campus (private) while bursting stateless web/API traffic onto elastic public-cloud instances during peaks.",
  },
  {
    id: "D3",
    category: "Deployment Model",
    priority: 3,
    condition: "Data does not require campus residency AND workload context is Education / Shared Institutions.",
    outcome: "Community",
    rationale:
      "A community cloud lets colleges and partner labs share infrastructure costs, governance standards, and academic compliance rules.",
  },
  {
    id: "D4",
    category: "Deployment Model",
    priority: 4,
    condition: "Data does not require campus residency and it is a general startup or commercial workload.",
    outcome: "Public",
    rationale:
      "Public cloud removes upfront hardware CapEx, supports rapid pay-as-you-go elasticity, and scales cleanly as startup users grow.",
  },
];

export const CLOUD_CONCEPT_NOTES = [
  {
    title: "On-demand self-service",
    detail:
      "Provisions compute resources automatically when traffic rises, without manual server orders or IT tickets.",
  },
  {
    title: "Rapid elasticity",
    detail:
      "Scales instance count up and down across the 24-hour curve. Our simulator models the 1-hour boot delay to show why proactive scaling matters.",
  },
  {
    title: "Measured service",
    detail:
      "Every resource on the ABES Cloud rate card is metered separately: hourly compute, GB-month storage, and per-GB outbound transfer.",
  },
  {
    title: "CapEx vs OpEx economics",
    detail:
      "On-premise requires ₹2,40,000 upfront per server (amortized over 36 months) plus power/upkeep. Cloud turns capital expenditure into flexible monthly operating expenditure.",
  },
];
