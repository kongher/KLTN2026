const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const serviceService = require("../services/serviceService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await serviceService.listServices(
    req.query,
    req.user?.role
  );
  return success(res, "Đã tải danh sách dịch vụ", items, 200, { pagination });
});

const getById = asyncHandler(async (req, res) => {
  const data = await serviceService.getServiceById(req.params.id, req.user?.role);
  return success(res, "Đã tải dịch vụ", data);
});

const create = asyncHandler(async (req, res) => {
  const data = await serviceService.createService(req.body, req.user);
  return success(res, "Đã tạo dịch vụ", data, 201);
});

const update = asyncHandler(async (req, res) => {
  const data = await serviceService.updateService(req.params.id, req.body, req.user);
  return success(res, "Đã cập nhật dịch vụ", data);
});

const changeStatus = asyncHandler(async (req, res) => {
  const data = await serviceService.changeServiceStatus(req.params.id, req.body.status, req.user);
  return success(res, "Đã cập nhật trạng thái dịch vụ", data);
});

const remove = asyncHandler(async (req, res) => {
  await serviceService.deleteService(req.params.id, req.user);
  return success(res, "Đã xóa dịch vụ");
});

module.exports = {
  list,
  getById,
  create,
  update,
  changeStatus,
  remove,
};
