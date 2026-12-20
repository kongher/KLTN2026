const validate = require("../middlewares/validate");
const {
  isNonEmptyString,
  isEmail,
  isPhone,
  isTemporaryPassword,
  optionalString,
  isUuid,
} = require("./common");

const STAFF_STATUSES = new Set(["ACTIVE", "INACTIVE"]);
const ACCOUNT_ROLES = new Set(["STAFF", "ADMIN"]);
const GENDERS = new Set(["MALE", "FEMALE", "OTHER"]);

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function validateDateOfBirth(value, { required = false } = {}) {
  if (value === undefined || value === null || value === "") {
    return required ? "Ngày sinh là bắt buộc" : null;
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return "Ngày sinh không hợp lệ";
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "Ngày sinh không hợp lệ";
  }
  if (year < 1900 || value > todayString()) {
    return "Ngày sinh không hợp lệ";
  }
  return null;
}

function validateStaffFields(body, { partial = false, requirePassword = false, requireDemographics = false } = {}) {
  const errors = [];
  const { name, email, phone, password, specialization, avatar, status, role, dateOfBirth, gender } =
    body || {};

  if (!partial || name !== undefined) {
    if (!isNonEmptyString(name) || name.trim().length < 2) {
      errors.push("Họ tên phải có ít nhất 2 ký tự");
    }
  }

  if (!partial || email !== undefined) {
    if (!isEmail(email)) {
      errors.push("Vui lòng nhập email hợp lệ");
    }
  }

  if (!partial || phone !== undefined) {
    if (!isPhone(phone)) {
      errors.push("Vui lòng nhập số điện thoại Việt Nam hợp lệ");
    }
  }

  if (requirePassword || password !== undefined) {
    if (requirePassword) {
      if (!isTemporaryPassword(password)) {
        errors.push("Mật khẩu tạm phải từ 4 đến 72 ký tự");
      }
    } else if (password !== undefined && !isTemporaryPassword(password)) {
      errors.push("Mật khẩu tạm phải từ 4 đến 72 ký tự");
    }
  }

  if (!optionalString(specialization, 150)) {
    errors.push("Chuyên môn quá dài");
  }

  if (!optionalString(avatar, 500)) {
    errors.push("Đường dẫn ảnh đại diện quá dài");
  }

  if (status !== undefined && !STAFF_STATUSES.has(status)) {
    errors.push("Trạng thái phải là đang hoạt động hoặc ngưng hoạt động");
  }

  if (role !== undefined && !ACCOUNT_ROLES.has(role)) {
    errors.push("Vai trò phải là nhân viên hoặc quản trị viên");
  }

  if (requireDemographics || dateOfBirth !== undefined) {
    const dateError = validateDateOfBirth(dateOfBirth, { required: requireDemographics });
    if (dateError) errors.push(dateError);
  }

  if (requireDemographics || (gender !== undefined && gender !== "" && gender !== null)) {
    if (!GENDERS.has(gender)) {
      errors.push("Giới tính không hợp lệ");
    }
  }

  return errors;
}

const create = validate((req) =>
  validateStaffFields(req.body, {
    partial: false,
    requirePassword: true,
    requireDemographics: true,
  })
);

const update = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã nhân viên không hợp lệ");
  }

  errors.push(...validateStaffFields(req.body, { partial: true, requirePassword: false }));

  if (req.body?.email !== undefined) {
    errors.push("Email chỉ được đổi sau khi xác minh OTP");
  }

  const { name, phone, password, specialization, avatar, status, role, dateOfBirth, gender } =
    req.body || {};
  if (
    name === undefined &&
    phone === undefined &&
    password === undefined &&
    specialization === undefined &&
    avatar === undefined &&
    status === undefined &&
    role === undefined &&
    dateOfBirth === undefined &&
    gender === undefined
  ) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }

  return errors;
});

const idParam = validate((req) => {
  if (!isUuid(req.params.id)) {
    return ["Mã nhân viên không hợp lệ"];
  }
  return [];
});

const status = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã nhân viên không hợp lệ");
  }

  const { status: nextStatus, locked } = req.body || {};
  const hasStatus = nextStatus !== undefined;
  const hasLocked = locked !== undefined;

  if (!hasStatus && !hasLocked) {
    errors.push("Vui lòng chọn trạng thái hoặc khóa tài khoản");
  }

  if (hasStatus && !STAFF_STATUSES.has(nextStatus)) {
    errors.push("Trạng thái phải là đang hoạt động hoặc ngưng hoạt động");
  }

  if (hasLocked && typeof locked !== "boolean") {
    errors.push("Trạng thái khóa không hợp lệ");
  }

  return errors;
});

const assignServices = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã nhân viên không hợp lệ");
  }

  const serviceIds = req.body?.serviceIds;
  if (!Array.isArray(serviceIds)) {
    errors.push("Danh sách dịch vụ không hợp lệ");
    return errors;
  }

  if (serviceIds.some((id) => !isUuid(id))) {
    errors.push("Danh sách dịch vụ không hợp lệ");
  }

  return errors;
});

const updateProfile = validate((req) => {
  const errors = validateStaffFields(req.body, {
    partial: true,
    requirePassword: false,
  });

  if (req.body?.status !== undefined) {
    errors.push("Nhân viên không được đổi trạng thái");
  }

  if (req.body?.role !== undefined || req.body?.roleId !== undefined) {
    errors.push("Nhân viên không được đổi vai trò");
  }

  if (req.body?.email !== undefined) {
    errors.push("Email chỉ được đổi sau khi xác minh OTP");
  }

  const { name, phone, specialization, avatar } = req.body || {};
  if (
    name === undefined &&
    phone === undefined &&
    specialization === undefined &&
    avatar === undefined
  ) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }

  return errors;
});

const emailChange = validate((req) => {
  const errors = [];
  if (req.params.id !== undefined && !isUuid(req.params.id)) {
    errors.push("Mã nhân viên không hợp lệ");
  }
  if (!isEmail(req.body?.newEmail)) {
    errors.push("Email mới không hợp lệ");
  }
  return errors;
});

const verifyEmailChange = validate((req) => {
  const otp = String(req.body?.otp || "").trim();
  if (!/^\d{6}$/.test(otp)) {
    return ["Mã OTP không đúng hoặc đã hết hạn"];
  }
  return [];
});

module.exports = {
  create,
  update,
  idParam,
  status,
  assignServices,
  updateProfile,
  emailChange,
  verifyEmailChange,
};
