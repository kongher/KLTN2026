const validate = require("../middlewares/validate");
const { isUuid, optionalString } = require("./common");

const BOOKING_STATUSES = new Set([
  "PENDING_PAYMENT",
  "PENDING",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "NO_SHOW",
]);
const BOOKING_PAYMENT_STATUSES = new Set([
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "REFUNDED",
  "PARTIALLY_REFUNDED",
]);
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidTime(value) {
  return typeof value === "string" && TIME_PATTERN.test(value.trim());
}

function isValidDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value.trim())) return false;
  const date = new Date(`${value.trim()}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime());
}

const create = validate((req) => {
  const errors = [];
  const { serviceId, staffId, bookingDate, startTime, note, voucherId, customerCouponId } =
    req.body || {};

  if (!isUuid(serviceId)) errors.push("Mã dịch vụ không hợp lệ");
  if (!isUuid(staffId)) errors.push("Mã nhân viên không hợp lệ");
  if (!isValidDate(bookingDate)) errors.push("Ngày đặt lịch phải theo dạng năm-tháng-ngày");
  if (!isValidTime(startTime)) errors.push("Giờ bắt đầu không hợp lệ");
  if (!optionalString(note, 2000)) errors.push("Ghi chú quá dài");
  if (voucherId !== undefined && voucherId !== null && voucherId !== "" && !isUuid(voucherId)) {
    errors.push("Mã giảm giá không hợp lệ");
  }
  if (
    customerCouponId !== undefined &&
    customerCouponId !== null &&
    customerCouponId !== "" &&
    !isUuid(customerCouponId)
  ) {
    errors.push("Mã giảm giá không hợp lệ");
  }

  return errors;
});

const idParam = validate((req) => {
  if (!isUuid(req.params.id)) return ["Mã lịch hẹn không hợp lệ"];
  return [];
});

function cancelReasonError(value, required) {
  if (value === undefined || value === null || value === "") {
    return required ? "Vui lòng chọn hoặc nhập lý do hủy lịch" : null;
  }
  if (typeof value !== "string") return "Lý do hủy không hợp lệ";
  const trimmed = value.trim();
  if (!trimmed) return required ? "Vui lòng chọn hoặc nhập lý do hủy lịch" : null;
  if (trimmed.length > 500) return "Lý do hủy tối đa 500 ký tự";
  return null;
}

const cancelReasonOptional = validate((req) => {
  const error = cancelReasonError(req.body?.cancelReason, false);
  return error ? [error] : [];
});

const cancelReasonRequired = validate((req) => {
  const error = cancelReasonError(req.body?.cancelReason, true);
  return error ? [error] : [];
});

const rejectReasonRequired = validate((req) => {
  const value = req.body?.rejectReason;
  if (typeof value !== "string" || !value.trim()) {
    return ["Vui lòng chọn hoặc nhập lý do từ chối lịch"];
  }
  if (value.trim().length > 500) return ["Lý do từ chối tối đa 500 ký tự"];
  return [];
});

const listQuery = validate((req) => {
  const errors = [];
  const { status, from, to, search, paymentStatus } = req.query || {};

  if (status !== undefined && status !== "ALL" && !BOOKING_STATUSES.has(status)) {
    errors.push("Bộ lọc trạng thái không hợp lệ");
  }
  if (
    paymentStatus !== undefined &&
    paymentStatus !== "ALL" &&
    !BOOKING_PAYMENT_STATUSES.has(paymentStatus)
  ) {
    errors.push("Bộ lọc trạng thái thanh toán không hợp lệ");
  }
  if (from !== undefined && !isValidDate(from)) errors.push("Ngày bắt đầu phải theo dạng năm-tháng-ngày");
  if (to !== undefined && !isValidDate(to)) errors.push("Ngày kết thúc phải theo dạng năm-tháng-ngày");
  if (search !== undefined && typeof search !== "string") {
    errors.push("Từ khóa tìm kiếm không hợp lệ");
  }

  return errors;
});

const availableStaffQuery = validate((req) => {
  const errors = [];
  const { serviceId, bookingDate } = req.query || {};

  if (!isUuid(serviceId)) errors.push("Mã dịch vụ không hợp lệ");
  if (bookingDate !== undefined && bookingDate !== "" && !isValidDate(bookingDate)) {
    errors.push("Ngày đặt lịch phải theo dạng năm-tháng-ngày");
  }

  return errors;
});

const availableSlotsQuery = validate((req) => {
  const errors = [];
  const { serviceId, staffId, bookingDate } = req.query || {};

  if (!isUuid(serviceId)) errors.push("Mã dịch vụ không hợp lệ");
  if (!isUuid(staffId)) errors.push("Mã nhân viên không hợp lệ");
  if (!isValidDate(bookingDate)) errors.push("Ngày đặt lịch phải theo dạng năm-tháng-ngày");

  return errors;
});

module.exports = {
  create,
  idParam,
  cancelReasonOptional,
  cancelReasonRequired,
  rejectReasonRequired,
  listQuery,
  availableStaffQuery,
  availableSlotsQuery,
  BOOKING_STATUSES,
};
