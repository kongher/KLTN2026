const { signVnpayParams, verifyVnpaySignature, buildVnpayPaymentUrl } = require("../src/utils/vnpayCrypto");

function pass(name) {
  console.log(`PASS  ${name}`);
}

function fail(name, detail) {
  console.error(`FAIL  ${name} — ${detail}`);
  process.exitCode = 1;
}

const secret = "TESTONLY_SECRET";
const params = {
  vnp_Version: "2.1.0",
  vnp_Command: "pay",
  vnp_TmnCode: "DEMO",
  vnp_Amount: "30000000",
  vnp_CurrCode: "VND",
  vnp_TxnRef: "SPA123",
  vnp_OrderInfo: "Test",
};

const hash = signVnpayParams(params, secret);
const withHash = { ...params, vnp_SecureHash: hash };

if (verifyVnpaySignature(withHash, hash, secret)) {
  pass("verify signature roundtrip");
} else {
  fail("verify signature roundtrip");
}

if (verifyVnpaySignature(withHash, "bad", secret) === false) {
  pass("reject invalid signature");
} else {
  fail("reject invalid signature");
}

const url = buildVnpayPaymentUrl("https://sandbox.vnpayment.vn/paymentv2/vpcpay.html", params, secret);
if (url.includes("vnp_SecureHash=")) {
  pass("build payment url");
} else {
  fail("build payment url");
}

const { readDepositPercent } = require("../src/config/vnpay");
if (readDepositPercent() >= 1 && readDepositPercent() < 100) {
  pass("default deposit percent");
} else {
  fail("default deposit percent");
}

console.log("\nDone. These tests do not call VNPay Sandbox.");