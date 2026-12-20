import api from "./api";
import type { ApiSuccess } from "../types/auth";

export type StatsPreset =
  | "today"
  | "yesterday"
  | "last7"
  | "thisWeek"
  | "thisMonth"
  | "lastMonth"
  | "thisYear"
  | "allTime"
  | "custom";

export type StatsGranularity = "day" | "week" | "month";

export type StatsQuery = {
  preset?: StatsPreset;
  from?: string;
  to?: string;
  granularity?: StatsGranularity;
  staffId?: string;
};

export type StatsPoint = { key: string; label: string; amount: number };

export type ServiceStat = {
  serviceId: string;
  name: string;
  count: number;
  revenue: number;
  share: number;
};

export type StaffStats = {
  range: { preset: StatsPreset; from: string; to: string };
  granularity: StatsGranularity;
  staff: { id: string };
  cards: {
    completedServices: number;
    completedBookings: number;
    revenue: number;
    unpaidReceivable: number;
    averageRating: number | null;
    reviewCount: number;
  };
  chart: StatsPoint[];
  services: ServiceStat[];
};

export type StaffPerformance = {
  staffId: string;
  name: string;
  status: string;
  completedServices: number;
  completedBookings: number;
  serviceValue: number;
  paidAmount: number;
  averageRating: number | null;
  reviewCount: number;
};

export type AdminRevenue = {
  range: { preset: StatsPreset; from: string; to: string };
  granularity: StatsGranularity;
  cards: {
    netRevenue: number;
    grossPaid: number;
    refundedAmount: number;
    unpaidReceivable: number;
    successTransactions: number;
    paidBookings: number;
    partialRefundCount: number;
  };
  chart: StatsPoint[];
  methods: { method: string; amount: number; count: number }[];
  staff: StaffPerformance[];
};

function toParams(query: Record<string, string | number | undefined> = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return params;
}

export async function fetchStaffStats(query: StatsQuery = {}) {
  const { data } = await api.get<ApiSuccess<StaffStats>>("/staff/stats", { params: toParams(query) });
  return data.data;
}

export async function fetchAdminRevenue(query: StatsQuery = {}) {
  const { data } = await api.get<ApiSuccess<AdminRevenue>>("/payments/summary", { params: toParams(query) });
  return data.data;
}

export async function downloadAdminReport(
  report: "transactions" | "staff" | "methods",
  query: StatsQuery & Record<string, string | undefined>
) {
  const response = await api.get("/payments/export", {
    params: toParams({ ...query, report }),
    responseType: "blob",
  });
  const header = String(response.headers["content-disposition"] || "");
  const matched = header.match(/filename="([^"]+)"/);
  const filename = matched?.[1] || `lumina-${report}.xlsx`;
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
