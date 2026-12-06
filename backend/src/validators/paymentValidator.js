const validate = require("../middlewares/validate");
const { isUuid } = require("./common");

const MANUAL_METHODS = new Set(["CASH", "BANK_TRANSFER", "OTHER"]);

const PAYMENT_TYPES = new Set(["FULL", "DEPOSIT"]);

const createVnpay = validate((req) => {
  const errors = [];
  const { bookingId, paymentType } = req.body || {};

  if (!isUuid(bookingId)) {
    errors.push("Invalid bookingId");
  }

  if (!paymentType || !PAYMENT_TYPES.has(paymentType)) {
    errors.push("paymentType must be FULL or DEPOSIT");
  }

  return errors;
});

const bookingIdParam = validate((req) => {
  if (!isUuid(req.params.bookingId)) {
    return ["Invalid booking id"];
  }
  return [];
});

const listQuery = validate((req) => {
  const errors = [];
  const { status, method, search, staffId, bookingPaymentStatus } = req.query || {};
  const bookingPaymentStatuses = new Set([
    "UNPAID",
    "PARTIALLY_PAID",
    "PAID",
    "REFUNDED",
    "PARTIALLY_REFUNDED",
  ]);

  const paymentStatuses = new Set(["PENDING", "SUCCESS", "FAILED", "CANCELLED", "EXPIRED"]);
  const methods = new Set(["VNPAY", "CASH", "BANK_TRANSFER", "OTHER"]);

  if (status !== undefined && !paymentStatuses.has(status)) {
    errors.push("Invalid status filter");
  }
  if (method !== undefined && !methods.has(method)) {
    errors.push("Invalid method filter");
  }
  if (search !== undefined && typeof search !== "string") {
    errors.push("search must be a string");
  }
  if (staffId !== undefined && staffId !== "" && !isUuid(staffId)) {
    errors.push("Invalid staffId");
  }
  if (
    bookingPaymentStatus !== undefined &&
    bookingPaymentStatus !== "ALL" &&
    !bookingPaymentStatuses.has(bookingPaymentStatus)
  ) {
    errors.push("Invalid booking payment status");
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
  if (!isUuid(req.params.id)) errors.push("Invalid payment id");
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
  createVnpay,
  bookingIdParam,
  listQuery,
  collectPayment,
  adjustPayment,
};