const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const accountAdminService = require("../services/accountAdminService");

const accessCheck = asyncHandler(async (req, res) => {
  return success(res, "Đã xác nhận quyền quản trị", {
    userId: req.user.userId,
    role: req.user.role,
  });
});

const listAccounts = asyncHandler(async (req, res) => {
  const { items, pagination, summary } = await accountAdminService.listAccounts(req.query);
  return success(res, "Đã tải danh sách tài khoản", items, 200, { pagination, summary });
});

module.exports = {
  accessCheck,
  listAccounts,
};
