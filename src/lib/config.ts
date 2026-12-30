/**
 * Single source of truth for Cloud Hackathon 2026 (25VA302) — Problem 2: CloudWise.
 *
 * Every system parameter and ABES Cloud rate card value from Page 1 lives here so
 * evaluators (and you during the viva!) can inspect or edit one file and see every
 * calculation, chart, recommendation, and API response update automatically.
 */

export const PROJECT_INFO = {
  projectName: "CloudWise",
  subtitle: "ABES Cloud Service-Model & Cost Advisor",
  problemNumber: 2 as const,
  courseCode: "25VA302",
  /** Set ROLL_NO in .env.local / Vercel Environment Variables (defaults to student roll number). */
  get rollNo(): string {
    return process.env.ROLL_NO?.trim() || "2500320100264";
  },
} as const;

export const SYSTEM_PARAMETERS = {
  /** Target CPU/throughput utilisation per running instance (70%). */
  targetUtilisation: 0.7,
  /** Minimum number of running instances at every hour of the day. */
  minimumInstances: 1,
  /** Hours a newly launched instance takes before it can serve traffic. */
  scaleUpDelayHours: 1,
  /** Simulation horizon in hours (one day). */
  hoursPerDay: 24,
  /** Standard billing month length. */
  daysPerMonth: 30,
  /** Total billable hours in a 30-day month (30 × 24). */
  hoursPerMonth: 720,
  /** On-premise server hardware amortization window in months. */
  onPremiseAmortizationMonths: 36,
  /** Break-even chart horizon in months. */
  breakEvenMonths: 48,
} as const;

export const RATE_CARD = {
  currencySymbol: "₹",
  iaasVms: {
    small: {
      id: "small",
      label: "IaaS VM Small",
      specs: "2 vCPU, 4 GB RAM",
      hourlyRate: 4, // ₹4 / hour
      capacityRps: 100, // 100 req/s
    },
    medium: {
      id: "medium",
      label: "IaaS VM Medium",
      specs: "4 vCPU, 8 GB RAM",
      hourlyRate: 8, // ₹8 / hour
      capacityRps: 200, // 200 req/s
    },
    large: {
      id: "large",
      label: "IaaS VM Large",
      specs: "8 vCPU, 16 GB RAM",
      hourlyRate: 16, // ₹16 / hour
      capacityRps: 400, // 400 req/s
    },
  },
  /** Reserved IaaS discount vs on-demand, billed for all 720 hours/month. */
  reservedDiscountRate: 0.4, // 40% off
  paas: {
    label: "PaaS App Instance",
    specs: "Managed runtime, scales 1 instance at a time",
    hourlyRate: 6, // ₹6 / hour
    capacityRps: 150, // 150 req/s
  },
  saas: {
    label: "SaaS Subscription",
    specs: "Fully managed per-seat subscription, unlimited capacity",
    monthlyPerUser: 150, // ₹150 / user / month
  },
  onPremise: {
    label: "On-Premise Server (= VM Large)",
    specs: "Dedicated campus hardware, 400 req/s each",
    oneTimeCost: 240000, // ₹2,40,000 one-time per server
    amortizationMonths: 36, // spread over 36 months
    monthlyPowerAndUpkeep: 3000, // ₹3,000 / month per server
    capacityRps: 400, // 400 req/s
  },
  storagePerGbMonth: 2, // ₹2 / GB-month
  dataTransferOutPerGb: 5, // ₹5 / GB
} as const;

export type VmSizeId = keyof typeof RATE_CARD.iaasVms;
