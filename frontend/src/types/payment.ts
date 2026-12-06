export type PaymentType = "FULL" | "DEPOSIT";

export type BookingPaymentStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export type PaymentSummary = {
  bookingId: string;
  bookingCode: string;
  totalPrice: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: BookingPaymentStatus;
  status: string;
  depositPercent: number;
};

export type PaymentTransaction = {
  id: string;
  transactionRef: string;
  transactionNo: string | null;
  amount: number;
  responseCode: string | null;
  paidAt: string | null;
};

export type PaymentDetails = {
  summary: PaymentSummary;
  payments: Array<{
    id: string;
    amount: number;
    method: string;
    paymentType: string;
    status: string;
    note?: string | null;
    bankVerified?: boolean;
    recordedBy?: { id: string; name: string; email: string } | null;
    createdAt: string;
  }>;
  latestTransaction: PaymentTransaction | null;
  lastSuccessTransaction: PaymentTransaction | null;
};