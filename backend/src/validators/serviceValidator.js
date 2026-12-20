const validate = require("../middlewares/validate");
const {
  isNonEmptyString,
  optionalString,
  isUuid,
  isNonNegativeNumber,
  isPositiveInteger,
} = require("./common");

const STATUSES = new Set(["ACTIVE", "INACTIVE"]);

const CODE_PATTERN = /^[A-Za-z0-9_-]{2,50}$/;

function validateServiceBody(body, { partial = false } = {}) {
  const errors = [];
  const { code, name, description, price, duration, categoryId, image, status } = body || {};

  if (!partial || code !== undefined) {
    if (!partial) {
      if (!isNonEmptyString(code) || !CODE_PATTERN.test(String(code).trim())) {
        errors.push("Mã dịch vụ gồm 2–50 ký tự: chữ, số, dấu gạch dưới hoặc gạch ngang");
      }
    } else if (code !== undefined) {
      if (!isNonEmptyString(code) || !CODE_PATTERN.test(String(code).trim())) {
        errors.push("Mã dịch vụ không hợp lệ");
      }
    }
  }

  if (!partial || name !== undefined) {
    if (!isNonEmptyString(name) || name.trim().length < 2) {
      errors.push("Vui lòng nhập tên dịch vụ");
    }
  }

  if (!optionalString(description, 5000)) {
    errors.push("Mô tả quá dài");
  }

  if (!partial || price !== undefined) {
    if (!isNonNegativeNumber(price)) {
      errors.push("Giá phải lớn hơn hoặc bằng 0");
    }
  }

  if (!partial || duration !== undefined) {
    if (!isPositiveInteger(Number(duration))) {
      errors.push("Thời lượng phải lớn hơn 0");
    }
  }

  if (!partial || categoryId !== undefined) {
    if (!isUuid(categoryId)) {
      errors.push("Mã danh mục không hợp lệ");
    }
  }

  if (!optionalString(image, 500)) {
    errors.push("Đường dẫn ảnh quá dài");
  }

  if (status !== undefined && !STATUSES.has(status)) {
    errors.push("Trạng thái phải là đang hoạt động hoặc ngưng hoạt động");
  }

  return errors;
}

const create = validate((req) => validateServiceBody(req.body, { partial: false }));

const update = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã dịch vụ không hợp lệ");
  }
  errors.push(...validateServiceBody(req.body, { partial: true }));
  const { code, name, description, price, duration, categoryId, image, status } = req.body || {};
  if (
    code === undefined &&
    name === undefined &&
    description === undefined &&
    price === undefined &&
    duration === undefined &&
    categoryId === undefined &&
    image === undefined &&
    status === undefined
  ) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }
  return errors;
});

const idParam = validate((req) => {
  if (!isUuid(req.params.id)) {
    return ["Mã dịch vụ không hợp lệ"];
  }
  return [];
});

const status = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã dịch vụ không hợp lệ");
  }
  if (!STATUSES.has(req.body?.status)) {
    errors.push("Trạng thái phải là đang hoạt động hoặc ngưng hoạt động");
  }
  return errors;
});

module.exports = {
  create,
  update,
  idParam,
  status,
};
