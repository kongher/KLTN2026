const validate = require("../middlewares/validate");
const { isNonEmptyString, isUuid } = require("./common");

function validateCreate(req) {
  const errors = [];
  const body = req.body || {};
  if (!isNonEmptyString(body.name)) errors.push("Vui lòng nhập tên chương trình");
  if (!isNonEmptyString(body.code)) errors.push("Vui lòng nhập mã giảm giá");
  if (!["PERCENTAGE", "FIXED"].includes(body.type)) errors.push("Loại không hợp lệ");
  if (body.value === undefined || Number(body.value) <= 0) errors.push("Giá trị không hợp lệ");
  const usageLimit = Number(body.usageLimit);
  if (
    body.usageLimit === undefined ||
    body.usageLimit === null ||
    body.usageLimit === "" ||
    !Number.isFinite(usageLimit) ||
    !Number.isInteger(usageLimit) ||
    usageLimit < 1
  ) {
    errors.push("Giới hạn lượt dùng phải là số nguyên dương");
  }
  if (!body.startDate || !body.endDate) errors.push("Vui lòng nhập ngày bắt đầu và ngày kết thúc");

  const hasUsers = Array.isArray(body.customerUserIds) && body.customerUserIds.length > 0;
  const assignAll = body.assignAllCustomers === true;
  if (!hasUsers && !assignAll) {
    errors.push("Hãy chọn khách hàng hoặc cấp cho tất cả khách hàng");
  }

  if (hasUsers) {
    for (const id of body.customerUserIds) {
      if (!isUuid(id)) errors.push("Mã khách hàng không hợp lệ");
    }
  }

  return errors;
}

function validateUpdate(req) {
  const errors = [];
  const body = req.body || {};
  if (body.name !== undefined && !isNonEmptyString(body.name)) errors.push("Tên không hợp lệ");
  if (body.type !== undefined && !["PERCENTAGE", "FIXED"].includes(body.type)) {
    errors.push("Loại không hợp lệ");
  }
  if (body.value !== undefined && Number(body.value) <= 0) errors.push("Giá trị không hợp lệ");
  return errors;
}

function validateStatus(req) {
  const errors = [];
  if (!["ACTIVE", "INACTIVE"].includes(req.body?.status)) {
    errors.push("Trạng thái không hợp lệ");
  }
  return errors;
}

function validateApply(req) {
  const errors = [];
  if (!isUuid(req.body?.customerCouponId)) errors.push("Mã giảm giá không hợp lệ");
  if (!isUuid(req.body?.serviceId)) errors.push("Mã dịch vụ không hợp lệ");
  return errors;
}

function validateAvailable(req) {
  const errors = [];
  if (!isUuid(req.query?.serviceId)) errors.push("Mã dịch vụ không hợp lệ");
  return errors;
}

const create = validate(validateCreate);
const update = validate(validateUpdate);
const status = validate(validateStatus);
const apply = validate(validateApply);
const available = validate(validateAvailable);
const idParam = validate((req) => {
  const errors = [];
  if (!isUuid(req.params?.id)) errors.push("Mã không hợp lệ");
  return errors;
});

module.exports = {
  create,
  update,
  status,
  apply,
  available,
  idParam,
};