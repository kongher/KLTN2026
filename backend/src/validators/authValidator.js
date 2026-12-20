const validate = require("../middlewares/validate");
const { isNonEmptyString, isEmail, isPhone, isPassword } = require("./common");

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

const register = validate((req) => {
  const errors = [];
  const { name, email, phone, password, dateOfBirth, gender } = req.body || {};

  if (!isNonEmptyString(name) || name.trim().length < 2) {
    errors.push("Họ tên phải có ít nhất 2 ký tự");
  }

  if (!isEmail(email)) {
    errors.push("Vui lòng nhập email hợp lệ");
  }

  if (!isPhone(phone)) {
    errors.push("Vui lòng nhập số điện thoại Việt Nam hợp lệ");
  }

  const dateError = validateDateOfBirth(dateOfBirth);
  if (dateError) {
    errors.push(dateError);
  }

  if (!GENDERS.has(gender)) {
    errors.push("Vui lòng chọn giới tính");
  }

  if (!isPassword(password)) {
    errors.push(
      "Mật khẩu phải từ 8 đến 72 ký tự, gồm ít nhất một chữ và một số"
    );
  }

  return errors;
});

const verifyEmailOtp = validate((req) => {
  const errors = [];
  const { email, otp } = req.body || {};

  if (!isEmail(email)) {
    errors.push("Vui lòng nhập email hợp lệ");
  }

  const code = String(otp ?? "").trim();
  if (!/^\d{6}$/.test(code)) {
    errors.push("Vui lòng nhập mã xác thực gồm 6 chữ số");
  }

  return errors;
});

const resendEmailOtp = validate((req) => {
  const errors = [];
  if (!isEmail(req.body?.email)) {
    errors.push("Vui lòng nhập email hợp lệ");
  }
  return errors;
});

const login = validate((req) => {
  const errors = [];
  const { email, phone, identifier, password } = req.body || {};
  const loginId = identifier || email || phone;

  if (!isNonEmptyString(loginId)) {
    errors.push("Vui lòng nhập email hoặc số điện thoại");
  }

  if (!isNonEmptyString(password)) {
    errors.push("Vui lòng nhập mật khẩu");
  }

  return errors;
});

const forgotPassword = validate((req) => {
  const errors = [];
  if (!isEmail(req.body?.email)) {
    errors.push("Vui lòng nhập email hợp lệ");
  }
  return errors;
});

const verifyPasswordResetOtp = validate((req) => {
  const errors = [];
  const { email, otp } = req.body || {};

  if (!isEmail(email)) {
    errors.push("Vui lòng nhập email hợp lệ");
  }

  const code = String(otp ?? "").trim();
  if (!/^\d{6}$/.test(code)) {
    errors.push("Vui lòng nhập mã xác thực gồm 6 chữ số");
  }

  return errors;
});

const resendPasswordResetOtp = validate((req) => {
  const errors = [];
  if (!isEmail(req.body?.email)) {
    errors.push("Vui lòng nhập email hợp lệ");
  }
  return errors;
});

const resetPassword = validate((req) => {
  const errors = [];
  const { token, newPassword } = req.body || {};

  if (!isNonEmptyString(token)) {
    errors.push("Thiếu mã đặt lại mật khẩu");
  }

  if (!isPassword(newPassword)) {
    errors.push(
      "Mật khẩu phải từ 8 đến 72 ký tự, gồm ít nhất một chữ và một số"
    );
  }

  return errors;
});

const setInitialPassword = validate((req) => {
  const errors = [];
  const { newPassword } = req.body || {};

  if (!isPassword(newPassword)) {
    errors.push(
      "Mật khẩu phải từ 8 đến 72 ký tự, gồm ít nhất một chữ và một số"
    );
  }

  return errors;
});

const changePassword = validate((req) => {
  const errors = [];
  const { currentPassword, newPassword } = req.body || {};

  if (!isNonEmptyString(currentPassword)) {
    errors.push("Vui lòng nhập mật khẩu hiện tại");
  }

  if (!isPassword(newPassword)) {
    errors.push(
      "Mật khẩu phải từ 8 đến 72 ký tự, gồm ít nhất một chữ và một số"
    );
  }

  if (currentPassword && newPassword && currentPassword === newPassword) {
    errors.push("Mật khẩu mới phải khác mật khẩu hiện tại");
  }

  return errors;
});

module.exports = {
  register,
  verifyEmailOtp,
  resendEmailOtp,
  login,
  forgotPassword,
  verifyPasswordResetOtp,
  resendPasswordResetOtp,
  resetPassword,
  setInitialPassword,
  changePassword,
};
