const validate = require("../middlewares/validate");
const { isNonEmptyString, isUuid } = require("./common");

const create = validate((req) => {
  const errors = [];
  const { title, content, targetType, category, userIds } = req.body || {};

  if (!isNonEmptyString(title) || title.trim().length < 2 || title.trim().length > 200) {
    errors.push("Tiêu đề phải từ 2 đến 200 ký tự");
  }

  if (!isNonEmptyString(content) || content.trim().length < 2 || content.trim().length > 5000) {
    errors.push("Nội dung phải từ 2 đến 5000 ký tự");
  }

  if (!["ALL_STAFF", "ALL_CUSTOMER", "SPECIFIC"].includes(targetType)) {
    errors.push("Đối tượng nhận thông báo không hợp lệ");
  }

  if (
    category !== undefined &&
    category !== "OPERATIONAL" &&
    category !== "PROMOTIONAL"
  ) {
    errors.push("Danh mục không hợp lệ");
  }

  if (targetType === "SPECIFIC") {
    if (!Array.isArray(userIds) || userIds.length === 0) {
      errors.push("Vui lòng chọn người nhận cụ thể");
    } else if (userIds.some((id) => !isUuid(id))) {
      errors.push("Danh sách người nhận có mã không hợp lệ");
    }
  }

  return errors;
});

const idParam = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) errors.push("Mã thông báo không hợp lệ");
  return errors;
});

module.exports = { create, idParam };