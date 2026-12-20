const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const staffService = require("../services/staffService");
const emailChangeService = require("../services/emailChangeService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await staffService.listStaff(req.query);
  return success(res, "Đã tải nhân viên", items, 200, { pagination });
});

const getById = asyncHandler(async (req, res) => {
  const data = await staffService.getStaffById(req.params.id);
  return success(res, "Đã tải nhân viên", data);
});

const create = asyncHandler(async (req, res) => {
  const data = await staffService.createStaff(req.body, req.user);
  return success(res, "Đã tạo nhân viên", data, 201);
});

const update = asyncHandler(async (req, res) => {
  const data = await staffService.updateStaff(req.params.id, req.body, {
    actorUserId: req.user.userId,
  });
  return success(res, "Đã cập nhật nhân viên", data);
});

const changeStatus = asyncHandler(async (req, res) => {
  const data = await staffService.changeStaffStatus(req.params.id, req.body, {
    actorUserId: req.user.userId,
  });
  return success(res, "Đã cập nhật trạng thái nhân viên", data);
});

const remove = asyncHandler(async (req, res) => {
  await staffService.deleteStaff(req.params.id, { actorUserId: req.user.userId });
  return success(res, "Đã xóa nhân viên");
});

const getServices = asyncHandler(async (req, res) => {
  const data = await staffService.getStaffServices(req.params.id);
  return success(res, "Đã tải dịch vụ của nhân viên", data);
});

const assignServices = asyncHandler(async (req, res) => {
  const data = await staffService.assignStaffServices(req.params.id, req.body.serviceIds, req.user);
  return success(res, "Đã cập nhật phân công dịch vụ", data);
});

const getProfile = asyncHandler(async (req, res) => {
  const data = await staffService.getMyProfile(req.user.userId);
  return success(res, "Đã tải hồ sơ nhân viên", data);
});

const updateProfile = asyncHandler(async (req, res) => {
  const data = await staffService.updateMyProfile(req.user.userId, req.body);
  return success(res, "Đã cập nhật hồ sơ nhân viên", data);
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
  const data = await staffService.getMyProfile(req.user.userId);
  return success(res, "Đã cập nhật email", data);
});

const resendMyEmailChange = asyncHandler(async (req, res) => {
  const data = await emailChangeService.resendEmailChange({ userId: req.user.userId });
  return success(res, "Đã gửi lại mã xác minh", data);
});

const requestStaffEmailChange = asyncHandler(async (req, res) => {
  const staff = await staffService.getStaffById(req.params.id);
  const data = await emailChangeService.requestEmailChange({
    userId: staff.userId,
    newEmail: req.body.newEmail,
    requestedById: req.user.userId,
  });
  return success(res, "Đã gửi yêu cầu đổi email", data);
});

module.exports = {
  list,
  getById,
  create,
  update,
  changeStatus,
  remove,
  getServices,
  assignServices,
  getProfile,
  updateProfile,
  getMyEmailChange,
  requestMyEmailChange,
  verifyMyEmailChange,
  resendMyEmailChange,
  requestStaffEmailChange,
};
