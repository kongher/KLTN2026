const validate = require("../middlewares/validate");
const { isUuid } = require("./common");

const MANUAL_METHODS = new Set(["CASH", "BANK_TRANSFER", "OTHER"]);

const bookingIdParam = validate((req) => {
  if (!isUuid(req.params.bookingId)) {
    return ["Mã lịch hẹn không hợp lệ"];
  }
  return [];
});

const listQuery = validate((req) => {
  const errors = [];
  const { status, method, search, staffId, bookingPaymentStatus, paymentType, preset, from, to, granularity } =
    req.query || {};
  const bookingPaymentStatuses = new Set([
    "UNPAID",
    "PARTIALLY_PAID",
    "PAID",
    "REFUNDED",
    "PARTIALLY_REFUNDED",
  ]);

  const paymentStatuses = new Set(["PENDING", "SUCCESS", "FAILED", "CANCELLED", "EXPIRED"]);
  const methods = new Set(["CASH", "BANK_TRANSFER", "OTHER"]);

  if (status !== undefined && !paymentStatuses.has(status)) {
    errors.push("Bộ lọc trạng thái không hợp lệ");
  }
  if (method !== undefined && !methods.has(method)) {
    errors.push("Bộ lọc phương thức không hợp lệ");
  }
  if (search !== undefined && typeof search !== "string") {
    errors.push("Từ khóa tìm kiếm không hợp lệ");
  }
  if (staffId !== undefined && staffId !== "" && !isUuid(staffId)) {
    errors.push("Mã nhân viên không hợp lệ");
  }
  if (
    bookingPaymentStatus !== undefined &&
    bookingPaymentStatus !== "ALL" &&
    !bookingPaymentStatuses.has(bookingPaymentStatus)
  ) {
    errors.push("Trạng thái thanh toán không hợp lệ");
  }
  if (paymentType !== undefined && paymentType !== "" && !["FULL", "DEPOSIT", "REMAINDER"].includes(paymentType)) {
    errors.push("Loại thanh toán không hợp lệ");
  }
  const presets = new Set([
    "today",
    "yesterday",
    "last7",
    "thisWeek",
    "thisMonth",
    "lastMonth",
    "thisYear",
    "allTime",
    "custom",
  ]);
  if (preset !== undefined && !presets.has(preset)) errors.push("Khoảng thời gian không hợp lệ");
  if (from !== undefined && from !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(from)) errors.push("Ngày bắt đầu phải theo dạng năm-tháng-ngày");
  if (to !== undefined && to !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(to)) errors.push("Ngày kết thúc phải theo dạng năm-tháng-ngày");
  if (granularity !== undefined && !["day", "week", "month"].includes(granularity)) {
    errors.push("Cách nhóm thời gian không hợp lệ");
  }

  return errors;
});

const collectPayment = validate((req) => {
  const errors = [];
  const { amount, method, idempotencyKey, bankTransferConfirmed, note } = req.body || {};
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    errors.push("Số tiền thanh toán không hợp lệ");
  }
  if (!MANUAL_METHODS.has(method)) {
    errors.push("Phương thức thanh toán không hợp lệ");
  }
  if (typeof idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(idempotencyKey)) {
    errors.push("Thiếu mã giao dịch, vui lòng mở lại cửa sổ thanh toán");
  }
  if (bankTransferConfirmed !== undefined && typeof bankTransferConfirmed !== "boolean") {
    errors.push("Xác nhận chuyển khoản không hợp lệ");
  }
  if (note !== undefined && note !== null && (typeof note !== "string" || note.length > 500)) {
    errors.push("Ghi chú tối đa 500 ký tự");
  }
  return errors;
});

const adjustPayment = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) errors.push("Mã giao dịch không hợp lệ");
  const { amount, method, confirm, bankTransferConfirmed, note } = req.body || {};
  if (confirm !== true) errors.push("Cần xác nhận trước khi điều chỉnh giao dịch");
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
    errors.push("Số tiền điều chỉnh không hợp lệ");
  }
  if (!MANUAL_METHODS.has(method)) errors.push("Phương thức thanh toán không hợp lệ");
  if (bankTransferConfirmed !== undefined && typeof bankTransferConfirmed !== "boolean") {
    errors.push("Xác nhận chuyển khoản không hợp lệ");
  }
  if (note !== undefined && note !== null && (typeof note !== "string" || note.length > 500)) {
    errors.push("Ghi chú tối đa 500 ký tự");
  }
  return errors;
});

module.exports = {
  bookingIdParam,
  listQuery,
  collectPayment,
  adjustPayment,
};