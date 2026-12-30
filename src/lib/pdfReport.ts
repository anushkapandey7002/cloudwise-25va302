import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { EstimateResponse, WorkloadInput } from "./types";

function pdfInr(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString("en-IN")}`;
}

/**
 * Generates a downloadable PDF scenario report completely client-side
 * so zero server memory or temp disk is used.
 */
export function exportScenarioPdf(
  name: string,
  workload: WorkloadInput,
  estimate: EstimateResponse,
  shareUrl?: string
) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  let y = 44;

  // Header
  doc.setFillColor(11, 110, 117);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 72, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("CloudWise — Cost & Architecture Report", margin, 36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("ABES Cloud Rate Card (Simulated) | Anushka Pandey (2500320100264) | 25VA302", margin, 54);

  y = 98;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(`Scenario: ${name || workload.name || "Untitled Workload"}`, margin, y);
  y += 16;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Generated: ${new Date().toLocaleString("en-IN")}${shareUrl ? `   |   Share URL: ${shareUrl}` : ""}`,
    margin,
    y
  );
  y += 22;

  // Workload summary + Recommendation
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Workload Summary", "Value", "Recommendation", "Decision"]],
    body: [
      ["Users", String(workload.users), "Service Model", `${estimate.recommendation.serviceModel} (Rule ${estimate.recommendation.serviceRuleId})`],
      ["Storage", `${workload.storageGb} GB`, "Deployment Model", `${estimate.recommendation.deploymentModel} (Rule ${estimate.recommendation.deploymentRuleId})`],
      ["Data Transfer Out", `${workload.dataOutGb} GB/mo`, "Lowest Cost Option", estimate.recommendation.cheapestOptionLabel],
      ["OS-Level Control", workload.osControlNeeded ? "Yes" : "No", "Lowest Monthly Total", pdfInr(estimate.recommendation.cheapestMonthlyTotal)],
      ["Data On Campus", workload.dataOnCampus ? "Yes" : "No", "Peak / Avg RPS", `${estimate.workloadSummary.peakRps} / ${estimate.workloadSummary.avgRps} req/s (${estimate.workloadSummary.burstinessRatio}x)`],
    ],
    headStyles: { fillColor: [11, 110, 117] },
    styles: { fontSize: 9, cellPadding: 6 },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Why this recommendation?", margin, y);
  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  const serviceLines = doc.splitTextToSize(`• Service: ${estimate.recommendation.serviceReason}`, 515);
  doc.text(serviceLines, margin, y);
  y += serviceLines.length * 12 + 4;
  const deployLines = doc.splitTextToSize(`• Deployment: ${estimate.recommendation.deploymentReason}`, 515);
  doc.text(deployLines, margin, y);
  y += deployLines.length * 12 + 16;

  // Monthly Cost Comparison
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Monthly Cost Comparison (30-day month = 720 hours)", margin, y);
  y += 6;

  const costRows = [
    estimate.costs.onDemandIaas,
    estimate.costs.reservedIaas,
    estimate.costs.mixedIaas,
    estimate.costs.paas,
    estimate.costs.saas,
    estimate.costs.onPremise,
  ].map((opt) => [
    opt.label,
    pdfInr(opt.computeMonthly),
    pdfInr(opt.storageMonthly),
    pdfInr(opt.transferMonthly),
    pdfInr(opt.totalMonthly),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Option", "Compute", "Storage", "Data Out", "Monthly Total"]],
    body: costRows,
    headStyles: { fillColor: [30, 64, 175] },
    styles: { fontSize: 9, cellPadding: 6 },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right", fontStyle: "bold" },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 18;
  const el = estimate.elasticity.iaas;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Elasticity & Mixed Plan Summary (${el.platformLabel})`, margin, y);
  y += 6;

  const breakEvenText =
    estimate.breakEven.breakEvenMonthVs.onDemandIaas !== null
      ? `Month ${estimate.breakEven.breakEvenMonthVs.onDemandIaas}`
      : "> 48 months";

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [["Metric", "Value"]],
    body: [
      ["Target Utilisation / Min Instances / Scale-up Delay", `${el.targetUtilisation * 100}% / ${el.minimumInstances} / ${el.scaleUpDelayHours} hour(s)`],
      ["Over-provisioning Waste (vs fixed peak)", `${el.overProvisioningWastePct}%`],
      ["Monthly Money Saved by Scaling", pdfInr(el.monthlyMoneySaved)],
      ["SLA Breach Hours (due to scale-up delay)", el.slaBreachHours.length ? el.slaBreachHours.map((h) => `${String(h).padStart(2, "0")}:00`).join(", ") : "None"],
      ["Optimal Mixed Plan", `${estimate.mixedPlan.optimalReserved} reserved + on-demand peak (${pdfInr(estimate.mixedPlan.totalMonthly)}/mo)`],
      ["On-Premise Break-Even vs On-Demand IaaS", breakEvenText],
    ],
    headStyles: { fillColor: [11, 110, 117] },
    styles: { fontSize: 9, cellPadding: 5 },
  });

  // Page 2: 24-hour Elasticity Table
  doc.addPage();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(`24-Hour Elasticity Schedule — ${el.platformLabel}`, margin, 44);

  autoTable(doc, {
    startY: 54,
    margin: { left: margin, right: margin },
    head: [["Hour", "Traffic (req/s)", "Needed", "Active", "Fixed Peak", "Util %", "Status"]],
    body: el.hourly.map((row) => [
      row.label,
      String(row.rps),
      String(row.needed),
      String(row.active),
      String(row.fixedPeak),
      `${row.utilisationPct.toFixed(1)}%`,
      row.isHardOverload ? "OVERLOAD" : row.isSlaBreach ? "SLA BREACH" : "OK",
    ]),
    headStyles: { fillColor: [11, 110, 117] },
    styles: { fontSize: 8.5, cellPadding: 4 },
  });

  const safeSlug = (name || "cloudwise-report")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`${safeSlug || "cloudwise-report"}.pdf`);
}
