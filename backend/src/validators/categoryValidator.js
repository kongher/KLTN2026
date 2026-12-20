const validate = require("../middlewares/validate");
const {
  isNonEmptyString,
  optionalString,
  isUuid,
} = require("./common");

const STATUSES = new Set(["ACTIVE", "INACTIVE"]);
const CODE_PATTERN = /^[A-Za-z0-9_-]{2,50}$/;

const create = validate((req) => {
  const errors = [];
  const { code, name, description, status } = req.body || {};

  if (!isNonEmptyString(code) || !CODE_PATTERN.test(String(code).trim())) {
    errors.push("Mã danh mục gồm 2–50 ký tự: chữ, số, dấu gạch dưới hoặc gạch ngang");
  }

  if (!isNonEmptyString(name) || name.trim().length < 2) {
    errors.push("Vui lòng nhập tên danh mục");
  }

  if (!optionalString(description, 2000)) {
    errors.push("Mô tả quá dài");
  }

  if (status !== undefined && !STATUSES.has(status)) {
    errors.push("Trạng thái phải là đang hoạt động hoặc ngưng hoạt động");
  }

  return errors;
});

const update = validate((req) => {
  const errors = [];
  const { name, description, status } = req.body || {};

  if (!isUuid(req.params.id)) {
    errors.push("Mã danh mục không hợp lệ");
  }

  if (name !== undefined && (!isNonEmptyString(name) || name.trim().length < 2)) {
    errors.push("Tên danh mục phải có ít nhất 2 ký tự");
  }

  if (!optionalString(description, 2000)) {
    errors.push("Mô tả quá dài");
  }

  if (status !== undefined && !STATUSES.has(status)) {
    errors.push("Trạng thái phải là đang hoạt động hoặc ngưng hoạt động");
  }

  if (name === undefined && description === undefined && status === undefined) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }

  return errors;
});

const idParam = validate((req) => {
  if (!isUuid(req.params.id)) {
    return ["Mã danh mục không hợp lệ"];
  }
  return [];
});

module.exports = {
  create,
  update,
  idParam,
};
