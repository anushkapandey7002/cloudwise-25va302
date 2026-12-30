import type { WorkloadInput } from "./types";

export interface WorkloadPreset {
  id: string;
  title: string;
  tag: string;
  description: string;
  workload: WorkloadInput;
}

export const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    id: "college-erp",
    title: "College ERP",
    tag: "Campus Classic",
    description: "Morning attendance & lecture rush with afternoon portal checks and quiet nights.",
    workload: {
      name: "ABES College ERP Portal",
      users: 800,
      trafficCurve: [
        10, 8, 6, 6, 10, 22, 48, 95, 210, 320, 290, 240,
        195, 250, 280, 220, 165, 110, 75, 58, 42, 30, 20, 14,
      ],
      storageGb: 450,
      dataOutGb: 620,
      osControlNeeded: false,
      dataOnCampus: true,
      context: "education",
      vmSize: "auto",
    },
  },
  {
    id: "food-delivery",
    title: "Food Delivery",
    tag: "Dual Spike",
    description: "Sharp lunch (12–14h) and dinner (19–22h) peaks ideal for seeing elasticity savings.",
    workload: {
      name: "CampusBite Food Delivery",
      users: 250,
      trafficCurve: [
        30, 18, 12, 8, 8, 14, 28, 48, 72, 95, 130, 260,
        420, 380, 175, 110, 95, 145, 295, 490, 460, 310, 145, 68,
      ],
      storageGb: 220,
      dataOutGb: 850,
      osControlNeeded: false,
      dataOnCampus: false,
      context: "startup",
      vmSize: "auto",
    },
  },
  {
    id: "result-day",
    title: "Result Day Surge",
    tag: "Extreme Burst",
    description: "Calm morning followed by a sudden exam-result wave testing scale-up delay SLA breaches.",
    workload: {
      name: "University Exam Result Portal",
      users: 1200,
      trafficCurve: [
        15, 12, 10, 10, 12, 18, 28, 45, 70, 110, 180, 520,
        680, 590, 390, 260, 190, 140, 110, 88, 62, 40, 26, 18,
      ],
      storageGb: 300,
      dataOutGb: 1200,
      osControlNeeded: true,
      dataOnCampus: true,
      context: "education",
      vmSize: "auto",
    },
  },
  {
    id: "incubation-saas",
    title: "Incubation MVP",
    tag: "Small Team",
    description: "Lean student startup SaaS product with steady office-hour load and low ops budget.",
    workload: {
      name: "ABES Incubation Analytics MVP",
      users: 25,
      trafficCurve: [
        6, 5, 4, 4, 5, 6, 10, 18, 32, 46, 54, 58,
        52, 60, 56, 48, 38, 28, 22, 18, 14, 10, 8, 6,
      ],
      storageGb: 80,
      dataOutGb: 120,
      osControlNeeded: false,
      dataOnCampus: false,
      context: "startup",
      vmSize: "auto",
    },
  },
  {
    id: "steady-api",
    title: "24/7 IoT Gateway",
    tag: "Steady Load",
    description: "Predictable, nearly flat traffic where reserved instances and on-premise shine.",
    workload: {
      name: "Smart Campus IoT Telemetry",
      users: 120,
      trafficCurve: [
        340, 335, 330, 332, 340, 348, 355, 360, 368, 372, 375, 370,
        366, 368, 374, 378, 370, 365, 360, 355, 352, 348, 344, 340,
      ],
      storageGb: 1200,
      dataOutGb: 400,
      osControlNeeded: true,
      dataOnCampus: true,
      context: "education",
      vmSize: "auto",
    },
  },
];

export const DEFAULT_WORKLOAD: WorkloadInput = WORKLOAD_PRESETS[1].workload;
