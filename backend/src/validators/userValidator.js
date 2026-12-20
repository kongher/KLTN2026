const validate = require("../middlewares/validate");
const { isEmail, isNonEmptyString, isPhone, optionalString } = require("./common");

const GENDERS = new Set(["MALE", "FEMALE", "OTHER"]);

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function validateDateOfBirth(value) {
  if (value === undefined || value === null || value === "") {
    return "Ngày sinh là bắt buộc";
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Ngày sinh không hợp lệ";
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    year < 1900 ||
    value > todayString()
  ) {
    return "Ngày sinh không hợp lệ";
  }
  return null;
}

const updateProfile = validate((req) => {
  const errors = [];
  const { name, phone, avatar, marketingEmailOptIn, dateOfBirth, gender } = req.body || {};

  if (name !== undefined && (!isNonEmptyString(name) || name.trim().length < 2)) {
    errors.push("Họ tên phải có ít nhất 2 ký tự");
  }

  if (phone !== undefined && !isPhone(phone)) {
    errors.push("Vui lòng nhập số điện thoại Việt Nam hợp lệ");
  }

  if (!optionalString(avatar, 500)) {
    errors.push("Đường dẫn ảnh đại diện quá dài");
  }

  if (
    marketingEmailOptIn !== undefined &&
    typeof marketingEmailOptIn !== "boolean"
  ) {
    errors.push("Lựa chọn nhận email không hợp lệ");
  }

  if (dateOfBirth !== undefined) {
    const dateError = validateDateOfBirth(dateOfBirth);
    if (dateError) errors.push(dateError);
  }

  if (gender !== undefined && !GENDERS.has(gender)) {
    errors.push("Vui lòng chọn giới tính");
  }

  if (
    name === undefined &&
    phone === undefined &&
    avatar === undefined &&
    marketingEmailOptIn === undefined &&
    dateOfBirth === undefined &&
    gender === undefined
  ) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }

  return errors;
});

const emailChange = validate((req) => {
  if (!isEmail(req.body?.newEmail)) {
    return ["Email mới không hợp lệ"];
  }
  return [];
});

const verifyEmailChange = validate((req) => {
  const otp = String(req.body?.otp || "").trim();
  if (!/^\d{6}$/.test(otp)) {
    return ["Mã OTP không đúng hoặc đã hết hạn"];
  }
  return [];
});

module.exports = {
  updateProfile,
  emailChange,
  verifyEmailChange,
};
