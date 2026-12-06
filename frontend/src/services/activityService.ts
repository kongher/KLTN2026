import api from "./api";
import type { ApiSuccess } from "../types/auth";
import type { BookingPaymentStatus, BookingStatus } from "../types/booking";
import type { Pagination } from "../types/service";

export type ActivityLog = {
  id: string;
  actorUserId: string | null;
  actorName: string;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  category: string;
  targetType: string;
  targetId: string | null;
  targetLabel: string;
  summary: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: string;
};

export type ServiceHistoryItem = {
  id: string;
  bookingCode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  staffId: string;
  staffName: string;
  serviceId: string;
  serviceName: string;
  date: string;
  startTime: string;
  endTime: string;
  totalPrice: number;
  paymentStatus: BookingPaymentStatus;
  status: BookingStatus;
  review: { rating: number; comment: string | null; status: string } | null;
};

export type ServiceHistoryDetail = ServiceHistoryItem & {
  customerEmail: string;
  duration: number | null;
  originalPrice: number;
  discount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentMethod: string | null;
  note: string | null;
  promotion: { code: string; name: string; type: string; value: number } | null;
  customerSpent: number;
  payments: Array<{
    id: string;
    amount: number;
    method: string;
    status: string;
    note: string | null;
    recordedBy: string | null;
    createdAt: string;
  }>;
};

export type CustomerHistoryItem = {
  id: string;
  at: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  group: "ACCOUNT" | "PROFILE" | "SERVICE";
  activity: string;
  content: string;
  actorName: string;
  bookingId: string | null;
  bookingCode: string | null;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
};

type Paginated<T> = ApiSuccess<T[]> & { pagination: Pagination };

function toParams(query: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  return params;
}

export async function fetchActivityLogs(query: Record<string, string | number | undefined>) {
  const { data } = await api.get<Paginated<ActivityLog>>("/admin/activity", {
    params: toParams(query),
  });
  return data;
}

export async function fetchServiceHistory(query: Record<string, string | number | undefined>) {
  const { data } = await api.get<Paginated<ServiceHistoryItem>>("/admin/activity/services", {
    params: toParams(query),
  });
  return data;
}

export async function fetchServiceHistoryDetail(id: string) {
  const { data } = await api.get<ApiSuccess<ServiceHistoryDetail>>(`/admin/activity/services/${id}`);
  return data.data;
}

export async function fetchCustomerHistory(query: Record<string, string | number | undefined>) {
  const { data } = await api.get<Paginated<CustomerHistoryItem>>("/admin/activity/customers", {
    params: toParams(query),
  });
  return data;
}
