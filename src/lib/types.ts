import type { VmSizeId } from "./config";

export type WorkloadContext = "startup" | "education" | "enterprise";
export type VmSelection = "auto" | VmSizeId;
export type ServiceModel = "IaaS" | "PaaS" | "SaaS";
export type DeploymentModel = "Public" | "Private" | "Hybrid" | "Community";

export interface WorkloadInput {
  name?: string;
  users: number;
  /** Exactly 24 non-negative req/s values representing hours 00:00..23:00 */
  trafficCurve: number[];
  storageGb: number;
  dataOutGb: number;
  osControlNeeded: boolean;
  dataOnCampus: boolean;
  /** Optional: helps distinguish Community vs Public deployment */
  context?: WorkloadContext;
  /** Optional: choose specific IaaS VM size or auto-pick cheapest */
  vmSize?: VmSelection;
}

export interface CostOptionBreakdown {
  id: "onDemandIaas" | "reservedIaas" | "paas" | "saas" | "onPremise" | "mixedIaas";
  label: string;
  subtitle: string;
  computeMonthly: number;
  storageMonthly: number;
  transferMonthly: number;
  totalMonthly: number;
  /** Present for on-premise: amortized hardware vs power/upkeep split */
  hardwareMonthly?: number;
  upkeepMonthly?: number;
  serversOrPeakInstances?: number;
  notes?: string;
}

export interface ElasticityHourPoint {
  hour: number;
  label: string;
  rps: number;
  needed: number;
  active: number;
  fixedPeak: number;
  effectiveCapacityRps: number;
  hardCapacityRps: number;
  utilisationPct: number;
  isSlaBreach: boolean;
  isHardOverload: boolean;
  shortfallInstances: number;
  hourlyCostIdeal: number;
  hourlyCostActive: number;
  hourlyCostFixed: number;
}

export interface ElasticitySummary {
  platformLabel: string;
  capacityPerInstanceRps: number;
  hourlyRate: number;
  targetUtilisation: number;
  minimumInstances: number;
  scaleUpDelayHours: number;
  peakRps: number;
  avgRps: number;
  burstinessRatio: number;
  peakInstances: number;
  fixedInstanceHoursPerDay: number;
  elasticInstanceHoursPerDay: number;
  activeInstanceHoursPerDay: number;
  overProvisioningWastePct: number;
  dailyFixedCost: number;
  dailyElasticCost: number;
  monthlyFixedCost: number;
  monthlyElasticCost: number;
  monthlyMoneySaved: number;
  slaBreachCount: number;
  hardOverloadCount: number;
  slaBreachHours: number[];
  hourly: ElasticityHourPoint[];
}

export interface MixedPlanPoint {
  reservedCount: number;
  reservedMonthly: number;
  onDemandBurstMonthly: number;
  totalComputeMonthly: number;
  totalMonthly: number;
}

export interface MixedPlanResult {
  vmSize: VmSizeId;
  vmLabel: string;
  optimalReserved: number;
  peakInstances: number;
  reservedComputeMonthly: number;
  onDemandBurstComputeMonthly: number;
  computeMonthly: number;
  storageMonthly: number;
  transferMonthly: number;
  totalMonthly: number;
  savingsVsOnDemand: number;
  savingsVsReserved: number;
  curve: MixedPlanPoint[];
}

export interface BreakEvenPoint {
  month: number;
  onPremiseCumulative: number;
  onDemandIaasCumulative: number;
  reservedIaasCumulative: number;
  mixedIaasCumulative: number;
  paasCumulative: number;
  saasCumulative: number;
}

export interface BreakEvenResult {
  onPremiseServers: number;
  onPremiseUpfront: number;
  onPremiseMonthlyUpkeep: number;
  months: BreakEvenPoint[];
  breakEvenMonthVs: {
    onDemandIaas: number | null;
    reservedIaas: number | null;
    mixedIaas: number | null;
    paas: number | null;
    saas: number | null;
  };
}

export interface RecommendationResult {
  serviceModel: ServiceModel;
  serviceRuleId: string;
  serviceReason: string;
  deploymentModel: DeploymentModel;
  deploymentRuleId: string;
  deploymentReason: string;
  cheapestOptionId: CostOptionBreakdown["id"];
  cheapestOptionLabel: string;
  cheapestMonthlyTotal: number;
  advisorNotes: string[];
}

export interface EstimateResponse {
  parameters: {
    targetUtilisation: number;
    minimumInstances: number;
    scaleUpDelayHours: number;
    daysPerMonth: number;
    hoursPerMonth: number;
    selectedVmSize: VmSizeId;
    vmSelectionMode: VmSelection;
  };
  workloadSummary: {
    users: number;
    storageGb: number;
    dataOutGb: number;
    osControlNeeded: boolean;
    dataOnCampus: boolean;
    context: WorkloadContext;
    avgRps: number;
    peakRps: number;
    peakHour: number;
    minRps: number;
    burstinessRatio: number;
  };
  recommendation: RecommendationResult;
  costs: {
    onDemandIaas: CostOptionBreakdown;
    reservedIaas: CostOptionBreakdown;
    paas: CostOptionBreakdown;
    saas: CostOptionBreakdown;
    onPremise: CostOptionBreakdown;
    mixedIaas: CostOptionBreakdown;
    vmComparison: Array<{
      vmSize: VmSizeId;
      label: string;
      hourlyRate: number;
      capacityRps: number;
      peakInstances: number;
      onDemandComputeMonthly: number;
      reservedComputeMonthly: number;
    }>;
  };
  elasticity: {
    iaas: ElasticitySummary;
    paas: ElasticitySummary;
  };
  mixedPlan: MixedPlanResult;
  breakEven: BreakEvenResult;
}

export interface SavedScenario {
  id: string;
  name: string;
  workload: WorkloadInput;
  estimate: EstimateResponse;
  ownerId: string | null;
  ownerName: string | null;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "user" | "evaluator";
}
