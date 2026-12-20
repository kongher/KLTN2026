const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const paymentService = require("../services/paymentService");

const getByBooking = asyncHandler(async (req, res) => {
  const data = await paymentService.getPaymentResultForBooking(
    { userId: req.user.userId, role: req.user.role },
    req.params.bookingId
  );
  return success(res, "Đã tải chi tiết thanh toán", data);
});

const recordCash = asyncHandler(async (req, res) => {
  const data = await paymentService.recordCashPayment(
    { userId: req.user.userId, role: req.user.role },
    req.params.bookingId,
    req.body?.note
  );
  return success(res, "Đã ghi nhận thanh toán", data);
});

const collect = asyncHandler(async (req, res) => {
  const data = await paymentService.recordManualPayment(
    { userId: req.user.userId, role: req.user.role },
    req.params.bookingId,
    req.body || {}
  );
  return success(res, "Đã ghi nhận thanh toán", data);
});

const adjust = asyncHandler(async (req, res) => {
  const data = await paymentService.adjustPayment(
    { userId: req.user.userId, role: req.user.role },
    req.params.id,
    req.body || {}
  );
  return success(res, "Đã điều chỉnh giao dịch", data);
});

const listAdmin = asyncHandler(async (req, res) => {
  const { items, pagination } = await paymentService.listAdminPayments(req.query);
  return success(res, "Đã tải danh sách thanh toán", items, 200, { pagination });
});

module.exports = {
  getByBooking,
  recordCash,
  collect,
  adjust,
  listAdmin,
};
