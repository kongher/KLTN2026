import type { AccountStatus, StaffAccountRole, StaffStatus } from "../types/staff";
import type { ScheduleStatus } from "../types/schedule";
import type { BookingStatus } from "../types/booking";

export const STAFF_STATUS_LABEL: Record<StaffStatus, string> = {
  ACTIVE: "Đang làm việc",
  INACTIVE: "Ngưng làm việc",
};

export const ACCOUNT_STATUS_LABEL: Record<AccountStatus, string> = {
  ACTIVE: "Hoạt động",
  INACTIVE: "Vô hiệu hóa",
  LOCKED: "Đã khóa",
  BANNED: "Bị cấm",
};

export const ROLE_LABEL: Record<StaffAccountRole, string> = {
  STAFF: "Nhân viên",
  ADMIN: "Quản trị",
};

export const SCHEDULE_STATUS_LABEL: Record<ScheduleStatus, string> = {
  AVAILABLE: "Sẵn sàng",
  UNAVAILABLE: "Tạm ngưng",
  OFF: "Nghỉ",
};

export const BOOKING_PAYMENT_STATUS_LABEL: Record<
  import("../types/booking").BookingPaymentStatus,
  string
> = {
  UNPAID: "Chưa thanh toán",
  PARTIALLY_PAID: "Thanh toán một phần",
  PAID: "Đã thanh toán đủ",
  REFUNDED: "Đã hoàn tiền",
  PARTIALLY_REFUNDED: "Hoàn tiền một phần",
};

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  VNPAY: "VNPay",
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  OTHER: "Phương thức khác",
  PAY_AT_SPA: "Thanh toán tại spa",
};

export const CATALOG_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  INACTIVE: "Ngưng hoạt động",
};

export const COUPON_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Đang áp dụng",
  INACTIVE: "Ngưng",
  EXPIRED: "Hết hạn",
};

export const CUSTOMER_COUPON_STATUS_LABEL: Record<string, string> = {
  AVAILABLE: "Có thể dùng",
  RESERVED: "Đang giữ",
  USED: "Đã dùng",
  EXPIRED: "Hết hạn",
  REVOKED: "Đã thu hồi",
};

export const EMAIL_SEND_STATUS_LABEL: Record<string, string> = {
  PENDING: "Chờ gửi",
  SENT: "Đã gửi",
  FAILED: "Gửi thất bại",
};

export const PAYMENT_TX_STATUS_LABEL: Record<string, string> = {
  SUCCESS: "Thành công",
  PENDING: "Đang chờ",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
};

export const GENDER_LABEL: Record<string, string> = {
  MALE: "Nam",
  FEMALE: "Nữ",
  OTHER: "Khác",
};

export const REVIEW_STATUS_LABEL: Record<string, string> = {
  VISIBLE: "Hiện",
  HIDDEN: "Ẩn",
};

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING_PAYMENT: "Chờ chọn thanh toán",
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  IN_PROGRESS: "Đang thực hiện",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  REJECTED: "Từ chối",
  NO_SHOW: "Khách không đến",
};

export function formatDateVi(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

const WEEKDAY_LABELS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

export function formatDateWithWeekday(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = WEEKDAY_LABELS[date.getUTCDay()] || "";
  const dd = String(day).padStart(2, "0");
  const mm = String(month).padStart(2, "0");
  return `${weekday}, ${dd}/${mm}/${year}`;
}

export function formatTimeHm(value: string) {
  return value.slice(0, 5);
}

export function formatShiftDuration(startTime: string, endTime: string) {
  const [startHour, startMinute] = formatTimeHm(startTime).split(":").map(Number);
  const [endHour, endMinute] = formatTimeHm(endTime).split(":").map(Number);
  const minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  if (!Number.isFinite(minutes) || minutes <= 0) return "";
  const hours = Math.round((minutes / 60) * 10) / 10;
  const label = Number.isInteger(hours) ? String(hours) : String(hours).replace(".", ",");
  return `${label} tiếng`;
}

export function formatShiftRange(startTime: string, endTime: string) {
  const duration = formatShiftDuration(startTime, endTime);
  const range = `${formatTimeHm(startTime)} - ${formatTimeHm(endTime)}`;
  return duration ? `${range} · ${duration}` : range;
}
