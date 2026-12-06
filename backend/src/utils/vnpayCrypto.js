const crypto = require("crypto");
const querystring = require("querystring");

function sortVnpayParams(params) {
  const sorted = {};
  const keys = Object.keys(params || {}).sort();
  for (const key of keys) {
    const value = params[key];
    if (value === undefined || value === null || value === "") continue;
    if (key === "vnp_SecureHash" || key === "vnp_SecureHashType") continue;
    sorted[key] = String(value);
  }
  return sorted;
}

function buildSignData(params) {
  const sorted = sortVnpayParams(params);
  return Object.keys(sorted)
    .map((key) => {
      const encodedKey = encodeURIComponent(key).replace(/%20/g, "+");
      const encodedValue = encodeURIComponent(sorted[key]).replace(/%20/g, "+");
      return `${encodedKey}=${encodedValue}`;
    })
    .join("&");
}

function signVnpayParams(params, hashSecret) {
  const signData = buildSignData(params);
  return crypto.createHmac("sha512", hashSecret).update(signData, "utf-8").digest("hex");
}

function verifyVnpaySignature(params, secureHash, hashSecret) {
  if (!secureHash) return false;
  const expected = signVnpayParams(params, hashSecret);
  const a = Buffer.from(String(secureHash).toLowerCase());
  const b = Buffer.from(expected.toLowerCase());
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function buildVnpayPaymentUrl(baseUrl, params, hashSecret) {
  const signed = { ...params, vnp_SecureHash: signVnpayParams(params, hashSecret) };
  const query = querystring.stringify(signed);
  return `${baseUrl}?${query}`;
}

function formatVnpayDate(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    String(date.getFullYear()) +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
}

module.exports = {
  sortVnpayParams,
  buildSignData,
  signVnpayParams,
  verifyVnpaySignature,
  buildVnpayPaymentUrl,
  formatVnpayDate,
};