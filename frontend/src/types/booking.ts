export type BookingStatus =
  | "PENDING_PAYMENT"
  | "PENDING"
  | "CONFIRMED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED"
  | "NO_SHOW";

export type BookingPaymentStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";

export type BookingStaff = {
  id: string;
  specialization: string | null;
  status: string;
  name?: string;
  email?: string;
  phone?: string;
  avatar?: string | null;
};

export type BookingCustomer = {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
};

export type BookingService = {
  id: string;
  name: string;
  duration: number;
  price: number;
  image: string | null;
  status: string;
};

export type Booking = {
  id: string;
  bookingCode: string;
  customerId: string;
  staffId: string;
  serviceId: string;
  voucherId: string | null;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  note: string | null;
  totalPrice: number;
  paidAmount?: number;
  remainingAmount?: number;
  paymentStatus?: BookingPaymentStatus;
  paymentMethod?: "VNPAY" | "PAY_AT_SPA" | null;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  cancelledByRole?: "CUSTOMER" | "STAFF" | "ADMIN" | null;
  cancelledBy?: { id: string; name: string } | null;
  rejectReason?: string | null;
  rejectedAt?: string | null;
  rejectedByRole?: "CUSTOMER" | "STAFF" | "ADMIN" | null;
  rejectedBy?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  service?: BookingService;
  staff?: BookingStaff;
  customer?: BookingCustomer;
  hasReview?: boolean;
  reviewId?: string | null;
};

export type AvailableSlot = {
  startTime: string;
  endTime: string;
  label: string;
};

export type BookingQuery = {
  status?: BookingStatus | "ALL";
  paymentStatus?: BookingPaymentStatus | "ALL";
  from?: string;
  to?: string;
  search?: string;
  page?: number;
  limit?: number;
};

export type CreateBookingPayload = {
  serviceId: string;
  staffId: string;
  bookingDate: string;
  startTime: string;
  note?: string;
  voucherId?: string;
  customerCouponId?: string;
};
