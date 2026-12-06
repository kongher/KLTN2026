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
      errors.push("Name is required and must be at least 2 characters");
    }
  }

  if (!partial || email !== undefined) {
    if (!isEmail(email)) {
      errors.push("A valid email is required");
    }
  }

  if (!partial || phone !== undefined) {
    if (!isPhone(phone)) {
      errors.push("A valid Vietnamese phone number is required");
    }
  }

  if (requirePassword || password !== undefined) {
    if (requirePassword) {
      if (!isTemporaryPassword(password)) {
        errors.push("Temporary password must be 4-72 characters");
      }
    } else if (password !== undefined && !isTemporaryPassword(password)) {
      errors.push("Temporary password must be 4-72 characters");
    }
  }

  if (!optionalString(specialization, 150)) {
    errors.push("Specialization is too long");
  }

  if (!optionalString(avatar, 500)) {
    errors.push("Avatar URL is too long");
  }

  if (status !== undefined && !STAFF_STATUSES.has(status)) {
    errors.push("Status must be ACTIVE or INACTIVE");
  }

  if (role !== undefined && !ACCOUNT_ROLES.has(role)) {
    errors.push("Role must be STAFF or ADMIN");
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
    errors.push("Invalid staff id");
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
    errors.push("At least one field is required");
  }

  return errors;
});

const idParam = validate((req) => {
  if (!isUuid(req.params.id)) {
    return ["Invalid staff id"];
  }
  return [];
});

const status = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Invalid staff id");
  }

  const { status: nextStatus, locked } = req.body || {};
  const hasStatus = nextStatus !== undefined;
  const hasLocked = locked !== undefined;

  if (!hasStatus && !hasLocked) {
    errors.push("Status or locked is required");
  }

  if (hasStatus && !STAFF_STATUSES.has(nextStatus)) {
    errors.push("Status must be ACTIVE or INACTIVE");
  }

  if (hasLocked && typeof locked !== "boolean") {
    errors.push("locked must be a boolean");
  }

  return errors;
});

const assignServices = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Invalid staff id");
  }

  const serviceIds = req.body?.serviceIds;
  if (!Array.isArray(serviceIds)) {
    errors.push("serviceIds must be an array");
    return errors;
  }

  if (serviceIds.some((id) => !isUuid(id))) {
    errors.push("All serviceIds must be valid UUIDs");
  }

  return errors;
});

const updateProfile = validate((req) => {
  const errors = validateStaffFields(req.body, {
    partial: true,
    requirePassword: false,
  });

  if (req.body?.status !== undefined) {
    errors.push("Staff cannot change status");
  }

  if (req.body?.role !== undefined || req.body?.roleId !== undefined) {
    errors.push("Staff cannot change role");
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
    errors.push("At least one field is required");
  }

  return errors;
});

const emailChange = validate((req) => {
  const errors = [];
  if (req.params.id !== undefined && !isUuid(req.params.id)) {
    errors.push("Invalid staff id");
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
