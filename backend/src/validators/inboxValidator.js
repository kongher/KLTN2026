const validate = require("../middlewares/validate");
const { isUuid } = require("./common");

const idParam = validate((req) => {
  if (!isUuid(req.params.id)) return ["Mã thông báo không hợp lệ"];
  return [];
});

module.exports = { idParam };