const validate = require("../middlewares/validate");
const { isNonEmptyString, isUuid } = require("./common");

const create = validate((req) => {
  const errors = [];
  const { bookingId, rating, comment } = req.body || {};

  if (!isUuid(bookingId)) {
    errors.push("Mã lịch hẹn không hợp lệ");
  }

  const value = Number(rating);
  if (!Number.isInteger(value) || value < 1 || value > 5) {
    errors.push("Số sao phải từ 1 đến 5");
  }

  if (comment !== undefined && comment !== null && comment !== "") {
    if (typeof comment !== "string" || comment.trim().length > 1000) {
      errors.push("Nhận xét tối đa 1000 ký tự");
    }
  }

  return errors;
});

const update = validate((req) => {
  const errors = [];
  const body = req.body || {};
  const { rating, comment } = body;

  const forbiddenKeys = {
    bookingId: "lịch hẹn",
    customerId: "khách hàng",
    serviceId: "dịch vụ",
    staffId: "nhân viên",
    status: "trạng thái",
    id: "mã đánh giá",
  };
  for (const [key, label] of Object.entries(forbiddenKeys)) {
    if (Object.prototype.hasOwnProperty.call(body, key)) {
      errors.push(`Không được thay đổi ${label}`);
    }
  }

  if (rating !== undefined) {
    const value = Number(rating);
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      errors.push("Số sao phải từ 1 đến 5");
    }
  }

  if (comment !== undefined && comment !== null && comment !== "") {
    if (typeof comment !== "string" || comment.trim().length > 1000) {
      errors.push("Nhận xét tối đa 1000 ký tự");
    }
  }

  if (rating === undefined && comment === undefined) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }

  return errors;
});

const idParam = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) errors.push("Mã đánh giá không hợp lệ");
  return errors;
});

const serviceIdParam = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.serviceId)) errors.push("Mã dịch vụ không hợp lệ");
  return errors;
});

const status = validate((req) => {
  const errors = [];
  const value = req.body?.status;
  if (value !== "VISIBLE" && value !== "HIDDEN") {
    errors.push("Trạng thái đánh giá phải là hiện hoặc ẩn");
  }
  return errors;
});

module.exports = {
  create,
  update,
  idParam,
  serviceIdParam,
  status,
};