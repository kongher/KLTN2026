const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const paymentService = require("../services/paymentService");
const AppError = require("../utils/appError");

const createVnpay = asyncHandler(async (req, res) => {
  const data = await paymentService.createVnpayPayment(
    { userId: req.user.userId, role: req.user.role },
    req.body,
    req
  );
  return success(res, "VNPay payment URL created", data);
});

const vnpayReturn = asyncHandler(async (req, res) => {
  try {
    const data = await paymentService.processVnpayReturn(req.query);
    const redirectUrl = `${data.clientReturnUrl}?bookingId=${encodeURIComponent(data.bookingId)}`;
    return res.redirect(302, redirectUrl);
  } catch (error) {
    const client =
      process.env.VNPAY_CLIENT_RETURN_URL?.trim() || "http://localhost:5173/payment/vnpay-return";
    const message =
      error instanceof AppError ? encodeURIComponent(error.message) : encodeURIComponent("Payment failed");
    return res.redirect(302, `${client}?error=${message}`);
  }
});

const vnpayIpn = asyncHandler(async (req, res) => {
  const result = await paymentService.processVnpayIpn(req.query);
  return res.status(200).json(result);
});

const getByBooking = asyncHandler(async (req, res) => {
  const data = await paymentService.getPaymentResultForBooking(
    { userId: req.user.userId, role: req.user.role },
    req.params.bookingId
  );
  return success(res, "Payment details", data);
});

const confirmPayAtSpa = asyncHandler(async (req, res) => {
  const data = await paymentService.confirmPayAtSpa(
    { userId: req.user.userId, role: req.user.role },
    req.params.bookingId
  );
  return success(res, "Booking confirmed for payment at spa", data);
});

const recordCash = asyncHandler(async (req, res) => {
  const data = await paymentService.recordCashPayment(
    { userId: req.user.userId, role: req.user.role },
    req.params.bookingId,
    req.body?.note
  );
  return success(res, "Cash payment recorded", data);
});

const collect = asyncHandler(async (req, res) => {
  const data = await paymentService.recordManualPayment(
    { userId: req.user.userId, role: req.user.role },
    req.params.bookingId,
    req.body || {}
  );
  return success(res, "Payment recorded", data);
});

const adjust = asyncHandler(async (req, res) => {
  const data = await paymentService.adjustPayment(
    { userId: req.user.userId, role: req.user.role },
    req.params.id,
    req.body || {}
  );
  return success(res, "Payment adjusted", data);
});

const listAdmin = asyncHandler(async (req, res) => {
  const { items, pagination } = await paymentService.listAdminPayments(req.query);
  return success(res, "Payments fetched", items, 200, { pagination });
});

module.exports = {
  createVnpay,
  vnpayReturn,
  vnpayIpn,
  getByBooking,
  recordCash,
  collect,
  adjust,
  confirmPayAtSpa,
  listAdmin,
};