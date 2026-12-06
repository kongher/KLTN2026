const AppError = require("../utils/appError");

function readDepositPercent() {
  const raw = process.env.VNPAY_DEPOSIT_PERCENT || "30";
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0 || value >= 100) {
    return 30;
  }
  return Math.round(value);
}

function getVnpayConfig({ requireSecrets = true } = {}) {
  const tmnCode = process.env.VNPAY_TMN_CODE?.trim() || "";
  const hashSecret = process.env.VNPAY_HASH_SECRET?.trim() || "";
  const paymentUrl =
    process.env.VNPAY_URL?.trim() || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html";
  const returnUrl =
    process.env.VNPAY_RETURN_URL?.trim() ||
    `http://localhost:${process.env.PORT || 5000}/api/payments/vnpay/return`;
  const clientReturnUrl =
    process.env.VNPAY_CLIENT_RETURN_URL?.trim() || "http://localhost:5173/payment/vnpay-return";
  const ipnUrl =
    process.env.VNPAY_IPN_URL?.trim() ||
    `http://localhost:${process.env.PORT || 5000}/api/payments/vnpay/ipn`;

  if (requireSecrets && (!tmnCode || !hashSecret)) {
    throw new AppError(
      "VNPay chưa được cấu hình. Admin cần bổ sung VNPAY_TMN_CODE và VNPAY_HASH_SECRET trong file .env.",
      503
    );
  }

  return {
    tmnCode,
    hashSecret,
    paymentUrl,
    returnUrl,
    clientReturnUrl,
    ipnUrl,
    depositPercent: readDepositPercent(),
    version: "2.1.0",
    command: "pay",
    currCode: "VND",
    locale: "vn",
    orderType: "other",
    expireMinutes: Number(process.env.VNPAY_EXPIRE_MINUTES || 15),
  };
}

module.exports = {
  getVnpayConfig,
  readDepositPercent,
};