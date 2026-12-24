import api from "./api";
import type { ApiSuccess } from "../types/auth";
import type { Pagination } from "../types/service";
import type { BookingPaymentStatus, PaymentDetails } from "../types/payment";

type PaginatedPayments = ApiSuccess<AdminPaymentRow[]> & { pagination: Pagination };

export type AdminPaymentRow = {
  id: string;
  bookingId: string;
  bookingCode: string;
  amount: number;
  method: string | null;
  paymentType: string | null;
  status: string | null;
  note: string | null;
  bankVerified: boolean;
  recordedBy: { id: string; name: string; email: string } | null;
  unpaidBooking?: boolean;
  bookingStatus: string;
  bookingPaymentStatus: BookingPaymentStatus;
  bookingTotal: number;
  bookingPaid: number;
  bookingRemaining: number;
  staffId: string | null;
  staffName: string | null;
  customerName: string | null;
  customerPhone: string | null;
  serviceName: string | null;
  bookingDate: string;
  startTime: string;
  endTime: string;
  createdAt: string | null;
};

export async function fetchBookingPayments(bookingId: string) {
  const { data } = await api.get<ApiSuccess<PaymentDetails>>(`/payments/booking/${bookingId}`);
  return data.data;
}

export async function recordCashPayment(bookingId: string, note?: string) {
  const { data } = await api.post<ApiSuccess<PaymentDetails["summary"]>>(
    `/payments/booking/${bookingId}/cash`,
    { note }
  );
  return data.data;
}

export async function recordManualPayment(
  bookingId: string,
  payload: {
    amount: number;
    method: "CASH" | "BANK_TRANSFER" | "OTHER";
    idempotencyKey: string;
    bankTransferConfirmed?: boolean;
    note?: string;
  }
) {
  const { data } = await api.post<ApiSuccess<PaymentDetails["summary"]>>(
    `/payments/booking/${bookingId}/collect`,
    payload
  );
  return data.data;
}

export async function adjustAdminPayment(
  paymentId: string,
  payload: {
    amount: number;
    method: "CASH" | "BANK_TRANSFER" | "OTHER";
    confirm: true;
    bankTransferConfirmed?: boolean;
    note?: string;
  }
) {
  const { data } = await api.patch<ApiSuccess<PaymentDetails["summary"]>>(
    `/payments/${paymentId}/adjust`,
    payload
  );
  return data.data;
}

export async function fetchAdminPayments(query: {
  page?: number;
  limit?: number;
  status?: string;
  method?: string;
  search?: string;
  staffId?: string;
  bookingPaymentStatus?: string;
  paymentType?: string;
  preset?: string;
  from?: string;
  to?: string;
}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const { data } = await api.get<PaginatedPayments>(`/payments?${params.toString()}`);
  return data;
}