const validate = require("../middlewares/validate");
const { isEmail, isNonEmptyString, isPhone, isUuid, optionalString } = require("./common");

const GENDERS = new Set(["MALE", "FEMALE", "OTHER"]);

function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function validateDateOfBirth(value) {
  if (value === undefined || value === null || value === "") return null;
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

const ACCOUNT_STATUSES = new Set(["ACTIVE", "INACTIVE", "LOCKED", "BANNED"]);

const listQuery = validate((req) => {
  const errors = [];
  const { accountStatus, sortBy, order } = req.query || {};

  if (accountStatus !== undefined && accountStatus !== "" && accountStatus !== "ALL") {
    if (!ACCOUNT_STATUSES.has(accountStatus)) {
      errors.push("Trạng thái tài khoản không hợp lệ");
    }
  }

  if (sortBy !== undefined && sortBy !== "" && sortBy !== "createdAt" && sortBy !== "name") {
    errors.push("Cột sắp xếp không hợp lệ");
  }

  if (order !== undefined && order !== "" && order !== "asc" && order !== "desc") {
    errors.push("Thứ tự sắp xếp không hợp lệ");
  }

  return errors;
});

const idParam = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã khách hàng không hợp lệ");
  }
  return errors;
});

const accountLock = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã khách hàng không hợp lệ");
  }
  if (typeof req.body?.locked !== "boolean") {
    errors.push("Trạng thái khóa không hợp lệ");
  }
  return errors;
});

const update = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã khách hàng không hợp lệ");
  }

  const { name, phone, avatar, dateOfBirth, gender, address } = req.body || {};
  if (req.body?.email !== undefined) {
    errors.push("Email chỉ được đổi sau khi xác minh OTP");
  }
  if (name !== undefined && (!isNonEmptyString(name) || name.trim().length < 2)) {
    errors.push("Họ tên phải có ít nhất 2 ký tự");
  }
  if (phone !== undefined && !isPhone(phone)) {
    errors.push("Số điện thoại không hợp lệ");
  }
  if (!optionalString(avatar, 500)) {
    errors.push("Đường dẫn ảnh đại diện quá dài");
  }
  if (!optionalString(address, 255)) {
    errors.push("Địa chỉ quá dài");
  }
  const dateError = validateDateOfBirth(dateOfBirth);
  if (dateError) errors.push(dateError);
  if (gender !== undefined && gender !== "" && gender !== null && !GENDERS.has(gender)) {
    errors.push("Giới tính không hợp lệ");
  }
  if (
    name === undefined &&
    phone === undefined &&
    avatar === undefined &&
    dateOfBirth === undefined &&
    gender === undefined &&
    address === undefined
  ) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }
  return errors;
});

const emailChange = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã khách hàng không hợp lệ");
  }
  if (!isEmail(req.body?.newEmail)) {
    errors.push("Email mới không hợp lệ");
  }
  return errors;
});

module.exports = {
  listQuery,
  idParam,
  accountLock,
  update,
  emailChange,
};