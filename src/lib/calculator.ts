import { RATE_CARD, SYSTEM_PARAMETERS, type VmSizeId } from "./config";
import type {
  BreakEvenPoint,
  BreakEvenResult,
  CostOptionBreakdown,
  ElasticityHourPoint,
  ElasticitySummary,
  EstimateResponse,
  MixedPlanPoint,
  MixedPlanResult,
  RecommendationResult,
  VmSelection,
  WorkloadContext,
  WorkloadInput,
} from "./types";

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Core sizing formula from Page 1:
 *   instances = ceil(rps / (capacity × targetUtilisation)), never below minimumInstances.
 * Subtracting 1e-9 avoids floating-point surprises on exact multiples (e.g. 210 / (300 * 0.7)).
 */
export function instancesNeededForHour(rps: number, capacityRps: number): number {
  const safeRps = Math.max(0, rps);
  if (safeRps === 0) return SYSTEM_PARAMETERS.minimumInstances;
  const effectiveCapacity = capacityRps * SYSTEM_PARAMETERS.targetUtilisation;
  const needed = Math.ceil(safeRps / effectiveCapacity - 1e-9);
  return Math.max(SYSTEM_PARAMETERS.minimumInstances, needed);
}

/**
 * Validates raw JSON input (used by POST /api/estimate and POST /api/scenarios).
 */
export function validateWorkloadInput(raw: unknown): {
  ok: true;
  data: Required<WorkloadInput>;
} | {
  ok: false;
  error: string;
} {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;

  const users = Number(obj.users);
  if (!Number.isFinite(users) || users < 0 || !Number.isInteger(users) || users > 1_000_000) {
    return { ok: false, error: "`users` must be a whole number between 0 and 1,000,000." };
  }

  if (!Array.isArray(obj.trafficCurve) || obj.trafficCurve.length !== SYSTEM_PARAMETERS.hoursPerDay) {
    return {
      ok: false,
      error: `\`trafficCurve\` must be an array of exactly ${SYSTEM_PARAMETERS.hoursPerDay} hourly req/s numbers.`,
    };
  }
  const trafficCurve: number[] = [];
  for (let i = 0; i < obj.trafficCurve.length; i++) {
    const val = Number(obj.trafficCurve[i]);
    if (!Number.isFinite(val) || val < 0 || val > 100_000) {
      return {
        ok: false,
        error: `\`trafficCurve[${i}]\` must be a number between 0 and 100,000 req/s.`,
      };
    }
    trafficCurve.push(round2(val));
  }

  const storageGb = Number(obj.storageGb);
  if (!Number.isFinite(storageGb) || storageGb < 0 || storageGb > 1_000_000) {
    return { ok: false, error: "`storageGb` must be a number between 0 and 1,000,000." };
  }

  const dataOutGb = Number(obj.dataOutGb);
  if (!Number.isFinite(dataOutGb) || dataOutGb < 0 || dataOutGb > 10_000_000) {
    return { ok: false, error: "`dataOutGb` must be a number between 0 and 10,000,000." };
  }

  if (typeof obj.osControlNeeded !== "boolean") {
    return { ok: false, error: "`osControlNeeded` must be a boolean (true or false)." };
  }
  if (typeof obj.dataOnCampus !== "boolean") {
    return { ok: false, error: "`dataOnCampus` must be a boolean (true or false)." };
  }

  const allowedContexts: WorkloadContext[] = ["startup", "education", "enterprise"];
  const context: WorkloadContext =
    typeof obj.context === "string" && allowedContexts.includes(obj.context as WorkloadContext)
      ? (obj.context as WorkloadContext)
      : "startup";

  const allowedVmSelections: VmSelection[] = ["auto", "small", "medium", "large"];
  const vmSize: VmSelection =
    typeof obj.vmSize === "string" && allowedVmSelections.includes(obj.vmSize as VmSelection)
      ? (obj.vmSize as VmSelection)
      : "auto";

  const name =
    typeof obj.name === "string" && obj.name.trim().length > 0
      ? obj.name.trim().slice(0, 100)
      : "Untitled Workload";

  return {
    ok: true,
    data: {
      name,
      users,
      trafficCurve,
      storageGb: round2(storageGb),
      dataOutGb: round2(dataOutGb),
      osControlNeeded: obj.osControlNeeded,
      dataOnCampus: obj.dataOnCampus,
      context,
      vmSize,
    },
  };
}

/**
 * Simulates 24-hour elastic scaling with the configured scale-up delay.
 * When needed[h] > active[h], the deficit takes `scaleUpDelayHours` to come online,
 * causing hour h to be flagged as an SLA breach hour.
 */
export function simulateElasticity(
  curve: number[],
  platformLabel: string,
  capacityPerInstanceRps: number,
  hourlyRate: number
): ElasticitySummary {
  const delay: number = SYSTEM_PARAMETERS.scaleUpDelayHours;
  const needed = curve.map((rps) => instancesNeededForHour(rps, capacityPerInstanceRps));
  const peakInstances = Math.max(...needed);
  const peakRps = Math.max(...curve);
  const avgRps = curve.reduce((a, b) => a + b, 0) / curve.length;
  const burstinessRatio = avgRps > 0 ? peakRps / avgRps : 1;

  // Track instances queued to become active at future hours.
  const pendingArrivals = new Array<number>(curve.length + delay + 2).fill(0);
  // Start day already warmed up for hour 0 demand (no artificial midnight cold start).
  let currentActive = Math.max(SYSTEM_PARAMETERS.minimumInstances, needed[0]);

  const hourly: ElasticityHourPoint[] = [];
  const slaBreachHours: number[] = [];
  let hardOverloadCount = 0;

  for (let h = 0; h < curve.length; h++) {
    // 1. Any instances booted `delay` hours ago now serve traffic.
    if (pendingArrivals[h] > 0) {
      currentActive += pendingArrivals[h];
      pendingArrivals[h] = 0;
    }

    const reqNeeded = needed[h];

    // 2. If delay is 0, scaling is instantaneous.
    if (delay === 0) {
      currentActive = reqNeeded;
    } else if (currentActive < reqNeeded) {
      // Launch only what isn't already in-flight so consecutive spikes don't double-order.
      let inFlight = 0;
      for (let future = h + 1; future <= h + delay; future++) {
        inFlight += pendingArrivals[future] || 0;
      }
      const deficitToOrder = reqNeeded - (currentActive + inFlight);
      if (deficitToOrder > 0) {
        pendingArrivals[h + delay] += deficitToOrder;
      }
    } else if (currentActive > reqNeeded) {
      // Scale down promptly when demand drops and cancel unnecessary pending launches.
      currentActive = reqNeeded;
      for (let future = h + 1; future <= h + delay; future++) {
        pendingArrivals[future] = 0;
      }
    }

    const activeThisHour = currentActive;
    const hardCapacityRps = activeThisHour * capacityPerInstanceRps;
    const effectiveCapacityRps = hardCapacityRps * SYSTEM_PARAMETERS.targetUtilisation;
    const rps = curve[h];
    const isSlaBreach = activeThisHour < reqNeeded;
    const isHardOverload = rps > hardCapacityRps + 1e-9;

    if (isSlaBreach) slaBreachHours.push(h);
    if (isHardOverload) hardOverloadCount += 1;

    const label = `${String(h).padStart(2, "0")}:00`;
    hourly.push({
      hour: h,
      label,
      rps: round2(rps),
      needed: reqNeeded,
      active: activeThisHour,
      fixedPeak: peakInstances,
      effectiveCapacityRps: round2(effectiveCapacityRps),
      hardCapacityRps: round2(hardCapacityRps),
      utilisationPct: hardCapacityRps > 0 ? round2((rps / hardCapacityRps) * 100) : 0,
      isSlaBreach,
      isHardOverload,
      shortfallInstances: Math.max(0, reqNeeded - activeThisHour),
      hourlyCostIdeal: round2(reqNeeded * hourlyRate),
      hourlyCostActive: round2(activeThisHour * hourlyRate),
      hourlyCostFixed: round2(peakInstances * hourlyRate),
    });
  }

  const fixedInstanceHoursPerDay = peakInstances * SYSTEM_PARAMETERS.hoursPerDay;
  const elasticInstanceHoursPerDay = needed.reduce((sum, n) => sum + n, 0);
  const activeInstanceHoursPerDay = hourly.reduce((sum, p) => sum + p.active, 0);

  const overProvisioningWastePct =
    fixedInstanceHoursPerDay > 0
      ? round2(((fixedInstanceHoursPerDay - elasticInstanceHoursPerDay) / fixedInstanceHoursPerDay) * 100)
      : 0;

  const dailyFixedCost = round2(fixedInstanceHoursPerDay * hourlyRate);
  const dailyElasticCost = round2(elasticInstanceHoursPerDay * hourlyRate);
  const monthlyFixedCost = round2(dailyFixedCost * SYSTEM_PARAMETERS.daysPerMonth);
  const monthlyElasticCost = round2(dailyElasticCost * SYSTEM_PARAMETERS.daysPerMonth);
  const monthlyMoneySaved = round2(monthlyFixedCost - monthlyElasticCost);

  return {
    platformLabel,
    capacityPerInstanceRps,
    hourlyRate,
    targetUtilisation: SYSTEM_PARAMETERS.targetUtilisation,
    minimumInstances: SYSTEM_PARAMETERS.minimumInstances,
    scaleUpDelayHours: SYSTEM_PARAMETERS.scaleUpDelayHours,
    peakRps: round2(peakRps),
    avgRps: round2(avgRps),
    burstinessRatio: round2(burstinessRatio),
    peakInstances,
    fixedInstanceHoursPerDay,
    elasticInstanceHoursPerDay,
    activeInstanceHoursPerDay,
    overProvisioningWastePct,
    dailyFixedCost,
    dailyElasticCost,
    monthlyFixedCost,
    monthlyElasticCost,
    monthlyMoneySaved,
    slaBreachCount: slaBreachHours.length,
    hardOverloadCount,
    slaBreachHours,
    hourly,
  };
}

/**
 * Bonus: Mixed plan optimizer — tests every integer count of reserved base instances
 * from 0 to peakInstances and covers spikes above that with on-demand instances.
 */
function calculateMixedPlan(
  vmSize: VmSizeId,
  curve: number[],
  storageMonthly: number,
  transferMonthly: number,
  pureOnDemandMonthly: number,
  pureReservedMonthly: number
): MixedPlanResult {
  const vm = RATE_CARD.iaasVms[vmSize];
  const needed = curve.map((rps) => instancesNeededForHour(rps, vm.capacityRps));
  const peakInstances = Math.max(...needed);
  const reservedHourlyRate = vm.hourlyRate * (1 - RATE_CARD.reservedDiscountRate);

  const curvePoints: MixedPlanPoint[] = [];
  let best: MixedPlanPoint | null = null;

  for (let r = 0; r <= peakInstances; r++) {
    const reservedMonthly = round2(r * SYSTEM_PARAMETERS.hoursPerMonth * reservedHourlyRate);
    const dailyBurstInstanceHours = needed.reduce((sum, n) => sum + Math.max(0, n - r), 0);
    const onDemandBurstMonthly = round2(
      dailyBurstInstanceHours * SYSTEM_PARAMETERS.daysPerMonth * vm.hourlyRate
    );
    const totalComputeMonthly = round2(reservedMonthly + onDemandBurstMonthly);
    const totalMonthly = round2(totalComputeMonthly + storageMonthly + transferMonthly);

    const point: MixedPlanPoint = {
      reservedCount: r,
      reservedMonthly,
      onDemandBurstMonthly,
      totalComputeMonthly,
      totalMonthly,
    };
    curvePoints.push(point);

    if (!best || point.totalComputeMonthly < best.totalComputeMonthly) {
      best = point;
    }
  }

  const chosen = best!;
  return {
    vmSize,
    vmLabel: vm.label,
    optimalReserved: chosen.reservedCount,
    peakInstances,
    reservedComputeMonthly: chosen.reservedMonthly,
    onDemandBurstComputeMonthly: chosen.onDemandBurstMonthly,
    computeMonthly: chosen.totalComputeMonthly,
    storageMonthly,
    transferMonthly,
    totalMonthly: chosen.totalMonthly,
    savingsVsOnDemand: round2(pureOnDemandMonthly - chosen.totalMonthly),
    savingsVsReserved: round2(pureReservedMonthly - chosen.totalMonthly),
    curve: curvePoints,
  };
}

/**
 * Bonus: Cumulative cash-out break-even chart comparing upfront on-premise CapEx + upkeep
 * against monthly cloud spend over 48 months.
 */
function calculateBreakEven(
  onPremiseServers: number,
  monthlyTotals: {
    onDemandIaas: number;
    reservedIaas: number;
    mixedIaas: number;
    paas: number;
    saas: number;
  }
): BreakEvenResult {
  const upfront = onPremiseServers * RATE_CARD.onPremise.oneTimeCost;
  const upkeep = onPremiseServers * RATE_CARD.onPremise.monthlyPowerAndUpkeep;

  const months: BreakEvenPoint[] = [];
  const breakEvenMonthVs: BreakEvenResult["breakEvenMonthVs"] = {
    onDemandIaas: null,
    reservedIaas: null,
    mixedIaas: null,
    paas: null,
    saas: null,
  };

  for (let m = 1; m <= SYSTEM_PARAMETERS.breakEvenMonths; m++) {
    const onPremCum = round2(upfront + m * upkeep);
    const point: BreakEvenPoint = {
      month: m,
      onPremiseCumulative: onPremCum,
      onDemandIaasCumulative: round2(m * monthlyTotals.onDemandIaas),
      reservedIaasCumulative: round2(m * monthlyTotals.reservedIaas),
      mixedIaasCumulative: round2(m * monthlyTotals.mixedIaas),
      paasCumulative: round2(m * monthlyTotals.paas),
      saasCumulative: round2(m * monthlyTotals.saas),
    };
    months.push(point);

    if (breakEvenMonthVs.onDemandIaas === null && onPremCum <= point.onDemandIaasCumulative) {
      breakEvenMonthVs.onDemandIaas = m;
    }
    if (breakEvenMonthVs.reservedIaas === null && onPremCum <= point.reservedIaasCumulative) {
      breakEvenMonthVs.reservedIaas = m;
    }
    if (breakEvenMonthVs.mixedIaas === null && onPremCum <= point.mixedIaasCumulative) {
      breakEvenMonthVs.mixedIaas = m;
    }
    if (breakEvenMonthVs.paas === null && onPremCum <= point.paasCumulative) {
      breakEvenMonthVs.paas = m;
    }
    if (breakEvenMonthVs.saas === null && onPremCum <= point.saasCumulative) {
      breakEvenMonthVs.saas = m;
    }
  }

  return {
    onPremiseServers,
    onPremiseUpfront: upfront,
    onPremiseMonthlyUpkeep: upkeep,
    months,
    breakEvenMonthVs,
  };
}

/**
 * Main pure estimator function called by UI, API routes, and PDF exporter.
 */
export function estimateWorkload(rawInput: WorkloadInput): EstimateResponse {
  const vmSelectionMode: VmSelection = rawInput.vmSize ?? "auto";
  const context: WorkloadContext = rawInput.context ?? "startup";
  const curve = rawInput.trafficCurve;

  const storageMonthly = round2(rawInput.storageGb * RATE_CARD.storagePerGbMonth);
  const transferMonthly = round2(rawInput.dataOutGb * RATE_CARD.dataTransferOutPerGb);

  // Compare all 3 IaaS VM sizes to support auto-selection and transparency.
  const vmComparison = (["small", "medium", "large"] as VmSizeId[]).map((size) => {
    const vm = RATE_CARD.iaasVms[size];
    const needed = curve.map((rps) => instancesNeededForHour(rps, vm.capacityRps));
    const peakInstances = Math.max(...needed);
    const onDemandComputeMonthly = round2(
      needed.reduce((sum, n) => sum + n, 0) * SYSTEM_PARAMETERS.daysPerMonth * vm.hourlyRate
    );
    const reservedComputeMonthly = round2(
      peakInstances *
        SYSTEM_PARAMETERS.hoursPerMonth *
        vm.hourlyRate *
        (1 - RATE_CARD.reservedDiscountRate)
    );
    return {
      vmSize: size,
      label: vm.label,
      hourlyRate: vm.hourlyRate,
      capacityRps: vm.capacityRps,
      peakInstances,
      onDemandComputeMonthly,
      reservedComputeMonthly,
    };
  });

  const selectedVmSize: VmSizeId =
    vmSelectionMode === "auto"
      ? vmComparison.reduce((best, curr) =>
          curr.onDemandComputeMonthly < best.onDemandComputeMonthly ? curr : best
        ).vmSize
      : vmSelectionMode;

  const selectedVm = RATE_CARD.iaasVms[selectedVmSize];
  const iaasElasticity = simulateElasticity(
    curve,
    selectedVm.label,
    selectedVm.capacityRps,
    selectedVm.hourlyRate
  );
  const paasElasticity = simulateElasticity(
    curve,
    RATE_CARD.paas.label,
    RATE_CARD.paas.capacityRps,
    RATE_CARD.paas.hourlyRate
  );

  // Monthly costs for each required option (compute, storage, transfer separately).
  const onDemandCompute = iaasElasticity.monthlyElasticCost;
  const onDemandIaas: CostOptionBreakdown = {
    id: "onDemandIaas",
    label: `On-Demand IaaS (${selectedVm.label.replace("IaaS VM ", "")})`,
    subtitle: `${selectedVm.specs} · ₹${selectedVm.hourlyRate}/hr · ${selectedVm.capacityRps} req/s`,
    computeMonthly: onDemandCompute,
    storageMonthly,
    transferMonthly,
    totalMonthly: round2(onDemandCompute + storageMonthly + transferMonthly),
    serversOrPeakInstances: iaasElasticity.peakInstances,
    notes: `Scales elastically (${iaasElasticity.elasticInstanceHoursPerDay} inst-hrs/day).`,
  };

  const reservedHourly = selectedVm.hourlyRate * (1 - RATE_CARD.reservedDiscountRate);
  const reservedCompute = round2(
    iaasElasticity.peakInstances * SYSTEM_PARAMETERS.hoursPerMonth * reservedHourly
  );
  const reservedIaas: CostOptionBreakdown = {
    id: "reservedIaas",
    label: `Reserved IaaS (${selectedVm.label.replace("IaaS VM ", "")})`,
    subtitle: `40% off (₹${round2(reservedHourly)}/hr) × ${iaasElasticity.peakInstances} peak inst × 720 hrs`,
    computeMonthly: reservedCompute,
    storageMonthly,
    transferMonthly,
    totalMonthly: round2(reservedCompute + storageMonthly + transferMonthly),
    serversOrPeakInstances: iaasElasticity.peakInstances,
    notes: "40% discount billed for all 720 hours/month at peak capacity.",
  };

  const paasCompute = paasElasticity.monthlyElasticCost;
  const paas: CostOptionBreakdown = {
    id: "paas",
    label: "PaaS App Platform",
    subtitle: `₹${RATE_CARD.paas.hourlyRate}/hr · ${RATE_CARD.paas.capacityRps} req/s per instance`,
    computeMonthly: paasCompute,
    storageMonthly,
    transferMonthly,
    totalMonthly: round2(paasCompute + storageMonthly + transferMonthly),
    serversOrPeakInstances: paasElasticity.peakInstances,
    notes: `Managed scaling (${paasElasticity.elasticInstanceHoursPerDay} inst-hrs/day).`,
  };

  const saasCompute = round2(rawInput.users * RATE_CARD.saas.monthlyPerUser);
  const saas: CostOptionBreakdown = {
    id: "saas",
    label: "SaaS Subscription",
    subtitle: `₹${RATE_CARD.saas.monthlyPerUser}/user/month · Unlimited capacity`,
    computeMonthly: saasCompute,
    storageMonthly,
    transferMonthly,
    totalMonthly: round2(saasCompute + storageMonthly + transferMonthly),
    notes: "Rate card applies storage and transfer uniformly for fair comparison.",
  };

  const onPremServers = Math.max(
    ...curve.map((rps) => instancesNeededForHour(rps, RATE_CARD.onPremise.capacityRps))
  );
  const onPremHardware = round2(
    onPremServers * (RATE_CARD.onPremise.oneTimeCost / RATE_CARD.onPremise.amortizationMonths)
  );
  const onPremUpkeep = round2(onPremServers * RATE_CARD.onPremise.monthlyPowerAndUpkeep);
  const onPremise: CostOptionBreakdown = {
    id: "onPremise",
    label: "On-Premise Server",
    subtitle: `${onPremServers} × VM Large eq. · 36-mo CapEx + upkeep`,
    computeMonthly: round2(onPremHardware + onPremUpkeep),
    storageMonthly: 0,
    transferMonthly: 0,
    totalMonthly: round2(onPremHardware + onPremUpkeep),
    hardwareMonthly: onPremHardware,
    upkeepMonthly: onPremUpkeep,
    serversOrPeakInstances: onPremServers,
    notes: "Local disk & campus LAN treated as ₹0 cloud storage/transfer.",
  };

  const mixedPlan = calculateMixedPlan(
    selectedVmSize,
    curve,
    storageMonthly,
    transferMonthly,
    onDemandIaas.totalMonthly,
    reservedIaas.totalMonthly
  );
  const mixedIaas: CostOptionBreakdown = {
    id: "mixedIaas",
    label: `Mixed IaaS (${mixedPlan.optimalReserved}R + burst)`,
    subtitle: `${mixedPlan.optimalReserved} reserved base + on-demand peak (${selectedVm.label.replace("IaaS VM ", "")})`,
    computeMonthly: mixedPlan.computeMonthly,
    storageMonthly,
    transferMonthly,
    totalMonthly: mixedPlan.totalMonthly,
    serversOrPeakInstances: mixedPlan.peakInstances,
    notes: `Saves ₹${mixedPlan.savingsVsOnDemand.toLocaleString("en-IN")}/mo vs pure On-Demand.`,
  };

  // Workload summary stats
  const peakRps = Math.max(...curve);
  const minRps = Math.min(...curve);
  const peakHour = curve.indexOf(peakRps);
  const avgRps = curve.reduce((a, b) => a + b, 0) / curve.length;
  const burstinessRatio = avgRps > 0 ? round2(peakRps / avgRps) : 1;

  // Recommendation engine (mirrors src/lib/rules.ts exactly!)
  const primaryOptions: CostOptionBreakdown[] = [
    onDemandIaas,
    reservedIaas,
    mixedIaas,
    paas,
    saas,
    onPremise,
  ];
  const cheapest = primaryOptions.reduce((best, curr) =>
    curr.totalMonthly < best.totalMonthly ? curr : best
  );

  let serviceModel: RecommendationResult["serviceModel"];
  let serviceRuleId: string;
  let serviceReason: string;

  if (rawInput.osControlNeeded) {
    serviceModel = "IaaS";
    serviceRuleId = "S1";
    serviceReason = `You marked OS-level control as required. Only IaaS (${selectedVm.label}) exposes full OS, networking, and custom runtime access.`;
  } else if (
    rawInput.users > 0 &&
    !rawInput.dataOnCampus &&
    saas.totalMonthly < paas.totalMonthly &&
    saas.totalMonthly < onDemandIaas.totalMonthly
  ) {
    serviceModel = "SaaS";
    serviceRuleId = "S2";
    serviceReason = `With ${rawInput.users} users and no OS-control or campus-residency requirement, SaaS (₹${saas.totalMonthly.toLocaleString("en-IN")}/mo) costs less than running PaaS (₹${paas.totalMonthly.toLocaleString("en-IN")}/mo) or On-Demand IaaS (₹${onDemandIaas.totalMonthly.toLocaleString("en-IN")}/mo).`;
  } else {
    serviceModel = "PaaS";
    serviceRuleId = "S3";
    serviceReason = rawInput.dataOnCampus
      ? `No OS-level control is required, so PaaS reduces operational overhead while keeping sensitive data on campus-approved infrastructure.`
      : `No OS-level control is required and per-user SaaS (₹${saas.totalMonthly.toLocaleString("en-IN")}/mo) exceeds managed compute, so PaaS (₹${paas.totalMonthly.toLocaleString("en-IN")}/mo) gives the best balance of cost and zero-ops velocity.`;
  }

  let deploymentModel: RecommendationResult["deploymentModel"];
  let deploymentRuleId: string;
  let deploymentReason: string;

  if (rawInput.dataOnCampus && (rawInput.osControlNeeded || burstinessRatio < 2.0)) {
    deploymentModel = "Private";
    deploymentRuleId = "D1";
    deploymentReason = `Data must stay on campus and ${
      rawInput.osControlNeeded ? "OS-level control is required" : `traffic is steady (${burstinessRatio}× peak-to-average < 2.0×)`
    }, making a dedicated private campus cloud the cleanest fit.`;
  } else if (rawInput.dataOnCampus && burstinessRatio >= 2.0) {
    deploymentModel = "Hybrid";
    deploymentRuleId = "D2";
    deploymentReason = `Data must stay on campus while traffic is spiky (${burstinessRatio}× peak-to-average ≥ 2.0×). Keep core data private on campus and burst stateless web load to public cloud.`;
  } else if (context === "education") {
    deploymentModel = "Community";
    deploymentRuleId = "D3";
    deploymentReason = `With no strict campus-residency lock and an Education workload context, a Community Cloud lets ABES and partner institutions share infrastructure and compliance standards.`;
  } else {
    deploymentModel = "Public";
    deploymentRuleId = "D4";
    deploymentReason = `No campus residency constraint applies, so Public Cloud maximizes elasticity, avoids ₹${(onPremServers * RATE_CARD.onPremise.oneTimeCost).toLocaleString("en-IN")} upfront server CapEx, and bills only for what you use.`;
  }

  const advisorNotes: string[] = [];
  if (mixedPlan.savingsVsOnDemand > 0 && mixedPlan.optimalReserved > 0) {
    advisorNotes.push(
      `Mixed Plan tip: Reserving ${mixedPlan.optimalReserved} base ${selectedVm.label} instance(s) and bursting peaks saves ₹${mixedPlan.savingsVsOnDemand.toLocaleString("en-IN")}/mo vs pure On-Demand.`
    );
  }
  if (iaasElasticity.slaBreachCount > 0) {
    advisorNotes.push(
      `Elasticity warning: ${iaasElasticity.slaBreachCount} hour(s) breach the 70% target due to the ${SYSTEM_PARAMETERS.scaleUpDelayHours}-hr scale-up delay (${iaasElasticity.slaBreachHours.map((h) => `${String(h).padStart(2, "0")}:00`).join(", ")}). Consider predictive pre-warming or keeping ${Math.min(iaasElasticity.peakInstances, Math.max(2, mixedPlan.optimalReserved))} warm instances.`
    );
  }
  if (cheapest.id === "onPremise") {
    advisorNotes.push(
      `On-Premise shows the lowest amortized monthly figure, but requires ₹${(onPremServers * RATE_CARD.onPremise.oneTimeCost).toLocaleString("en-IN")} upfront cash outlay over 36 months.`
    );
  } else if (
    (serviceModel === "PaaS" && cheapest.id !== "paas") ||
    (serviceModel === "IaaS" && !["onDemandIaas", "reservedIaas", "mixedIaas"].includes(cheapest.id))
  ) {
    advisorNotes.push(
      `Cost vs Governance: ${serviceModel} is recommended for your workload requirements, while ${cheapest.label} is lowest cost at ₹${cheapest.totalMonthly.toLocaleString("en-IN")}/mo.`
    );
  }

  const breakEven = calculateBreakEven(onPremServers, {
    onDemandIaas: onDemandIaas.totalMonthly,
    reservedIaas: reservedIaas.totalMonthly,
    mixedIaas: mixedIaas.totalMonthly,
    paas: paas.totalMonthly,
    saas: saas.totalMonthly,
  });

  return {
    parameters: {
      targetUtilisation: SYSTEM_PARAMETERS.targetUtilisation,
      minimumInstances: SYSTEM_PARAMETERS.minimumInstances,
      scaleUpDelayHours: SYSTEM_PARAMETERS.scaleUpDelayHours,
      daysPerMonth: SYSTEM_PARAMETERS.daysPerMonth,
      hoursPerMonth: SYSTEM_PARAMETERS.hoursPerMonth,
      selectedVmSize,
      vmSelectionMode,
    },
    workloadSummary: {
      users: rawInput.users,
      storageGb: rawInput.storageGb,
      dataOutGb: rawInput.dataOutGb,
      osControlNeeded: rawInput.osControlNeeded,
      dataOnCampus: rawInput.dataOnCampus,
      context,
      avgRps: round2(avgRps),
      peakRps: round2(peakRps),
      peakHour,
      minRps: round2(minRps),
      burstinessRatio,
    },
    recommendation: {
      serviceModel,
      serviceRuleId,
      serviceReason,
      deploymentModel,
      deploymentRuleId,
      deploymentReason,
      cheapestOptionId: cheapest.id,
      cheapestOptionLabel: cheapest.label,
      cheapestMonthlyTotal: cheapest.totalMonthly,
      advisorNotes,
    },
    costs: {
      onDemandIaas,
      reservedIaas,
      paas,
      saas,
      onPremise,
      mixedIaas,
      vmComparison,
    },
    elasticity: {
      iaas: iaasElasticity,
      paas: paasElasticity,
    },
    mixedPlan,
    breakEven,
  };
}

export function formatInr(amount: number, decimals = 0): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: decimals,
    minimumFractionDigits: decimals,
  }).format(amount);
}
