import api from "./api";
import type { ApiSuccess } from "../types/auth";
import type { Pagination } from "../types/service";
import type { BookingPaymentStatus, PaymentDetails, PaymentType } from "../types/payment";

type PaginatedPayments = ApiSuccess<AdminPaymentRow[]> & { pagination: Pagination };

export type AdminPaymentRow = {
  id: string;
  bookingId: string;
  bookingCode: string;
  amount: number;
  method: string;
  paymentType: string;
  status: string;
  note: string | null;
  bankVerified: boolean;
  recordedBy: { id: string; name: string; email: string } | null;
  bookingStatus: string;
  bookingPaymentStatus: BookingPaymentStatus;
  bookingTotal: number;
  bookingPaid: number;
  bookingRemaining: number;
  staffId: string | null;
  staffName: string | null;
  createdAt: string;
};

export async function createVnpayPayment(bookingId: string, paymentType: PaymentType) {
  const { data } = await api.post<
    ApiSuccess<{
      paymentUrl: string;
      amount: number;
      paymentType: PaymentType;
      depositPercent: number;
      transactionRef: string;
    }>
  >("/payments/vnpay/create", { bookingId, paymentType });
  return data.data;
}

export async function fetchBookingPayments(bookingId: string) {
  const { data } = await api.get<ApiSuccess<PaymentDetails>>(`/payments/booking/${bookingId}`);
  return data.data;
}

export async function confirmPayAtSpa(bookingId: string) {
  const { data } = await api.post<
    ApiSuccess<{
      id: string;
      bookingCode: string;
      status: string;
      paymentMethod: "PAY_AT_SPA";
      paymentStatus: "UNPAID";
    }>
  >(`/payments/booking/${bookingId}/pay-at-spa`);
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
}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const { data } = await api.get<PaginatedPayments>(`/payments?${params.toString()}`);
  return data;
}