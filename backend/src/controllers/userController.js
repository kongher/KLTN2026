const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const userService = require("../services/userService");
const emailChangeService = require("../services/emailChangeService");

const updateProfile = asyncHandler(async (req, res) => {
  const data = await userService.updateProfile(req.user.userId, req.body);
  return success(res, "Đã cập nhật hồ sơ", data);
});

const getMyEmailChange = asyncHandler(async (req, res) => {
  const data = await emailChangeService.getPendingEmailChange(req.user.userId);
  return success(res, "Đã tải trạng thái đổi email", data);
});

const requestMyEmailChange = asyncHandler(async (req, res) => {
  const data = await emailChangeService.requestEmailChange({
    userId: req.user.userId,
    newEmail: req.body.newEmail,
    requestedById: req.user.userId,
  });
  return success(res, "Đã gửi mã xác minh đến email mới", data);
});

const verifyMyEmailChange = asyncHandler(async (req, res) => {
  await emailChangeService.verifyEmailChange({
    userId: req.user.userId,
    otp: req.body.otp,
  });
  const data = await userService.getProfile(req.user.userId);
  return success(res, "Đã cập nhật email", data);
});

const resendMyEmailChange = asyncHandler(async (req, res) => {
  const data = await emailChangeService.resendEmailChange({ userId: req.user.userId });
  return success(res, "Đã gửi lại mã xác minh", data);
});

module.exports = {
  updateProfile,
  getMyEmailChange,
  requestMyEmailChange,
  verifyMyEmailChange,
  resendMyEmailChange,
};
