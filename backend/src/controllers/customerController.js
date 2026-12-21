const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const customerService = require("../services/customerService");
const emailChangeService = require("../services/emailChangeService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await customerService.listCustomers(req.query);
  return success(res, "Đã tải danh sách khách hàng", items, 200, { pagination });
});

const getById = asyncHandler(async (req, res) => {
  const data = await customerService.getCustomerById(req.params.id);
  return success(res, "Đã tải khách hàng", data);
});

const create = asyncHandler(async (req, res) => {
  const data = await customerService.createCustomer(req.body, req.user);
  return success(res, "Đã tạo khách hàng", data, 201);
});

const update = asyncHandler(async (req, res) => {
  const data = await customerService.updateCustomer(req.params.id, req.body, req.user);
  return success(res, "Đã cập nhật khách hàng", data);
});

const requestEmailChange = asyncHandler(async (req, res) => {
  const customer = await customerService.getCustomerById(req.params.id);
  const data = await emailChangeService.requestEmailChange({
    userId: customer.userId,
    newEmail: req.body.newEmail,
    requestedById: req.user.userId,
  });
  return success(res, "Đã gửi yêu cầu đổi email", data);
});

const changeLock = asyncHandler(async (req, res) => {
  const data = await customerService.changeCustomerLock(req.params.id, req.body, {
    actorUserId: req.user.userId,
  });
  return success(res, "Đã cập nhật trạng thái khách hàng", data);
});

const remove = asyncHandler(async (req, res) => {
  await customerService.deleteCustomer(req.params.id, { actorUserId: req.user.userId });
  return success(res, "Đã xóa khách hàng");
});

module.exports = {
  list,
  getById,
  create,
  update,
  requestEmailChange,
  changeLock,
  remove,
};