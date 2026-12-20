const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const authService = require("../services/authService");

const register = asyncHandler(async (req, res) => {
  const data = await authService.register(req.body);
  return success(res, "Đã gửi mã xác thực", data);
});

const verifyEmailOtp = asyncHandler(async (req, res) => {
  const data = await authService.verifyEmailOtp(req.body);
  return success(res, "Đăng ký thành công", data, 201);
});

const resendEmailOtp = asyncHandler(async (req, res) => {
  const data = await authService.resendEmailOtp(req.body);
  return success(res, "Đã gửi mã xác thực", data);
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.login(req.body);
  return success(res, "Đăng nhập thành công", data);
});

const me = asyncHandler(async (req, res) => {
  const data = await authService.getMe(req.user.userId);
  return success(res, "Đã tải tài khoản hiện tại", data);
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(
    req.user.userId,
    req.body.currentPassword,
    req.body.newPassword
  );
  return success(res, "Đổi mật khẩu thành công");
});

const setInitialPassword = asyncHandler(async (req, res) => {
  await authService.setInitialPassword(req.user.userId, req.body.newPassword);
  return success(res, "Đổi mật khẩu thành công");
});

const forgotPassword = asyncHandler(async (req, res) => {
  const data = await authService.forgotPassword(req.body.email);
  return success(res, "Đã gửi mã đặt lại mật khẩu", data);
});

const verifyPasswordResetOtp = asyncHandler(async (req, res) => {
  const data = await authService.verifyPasswordResetOtp(req.body);
  return success(res, "Xác thực thành công", data);
});

const resendPasswordResetOtp = asyncHandler(async (req, res) => {
  const data = await authService.resendPasswordResetOtp(req.body);
  return success(res, "Đã gửi mã đặt lại mật khẩu", data);
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body.token, req.body.newPassword);
  return success(res, "Đặt lại mật khẩu thành công");
});

const logout = asyncHandler(async (req, res) => {
  return success(res, "Đăng xuất thành công");
});

module.exports = {
  register,
  verifyEmailOtp,
  resendEmailOtp,
  login,
  me,
  changePassword,
  setInitialPassword,
  forgotPassword,
  verifyPasswordResetOtp,
  resendPasswordResetOtp,
  resetPassword,
  logout,
};
