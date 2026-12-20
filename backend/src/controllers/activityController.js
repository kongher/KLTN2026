const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const AppError = require("../utils/appError");
const activityLogService = require("../services/activityLogService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await activityLogService.listLogs(req.query);
  return success(res, "Đã tải lịch sử hoạt động", items, 200, { pagination });
});

const services = asyncHandler(async (req, res) => {
  const { items, pagination } = await activityLogService.listCompletedServices(req.query);
  return success(res, "Đã tải lịch sử dịch vụ", items, 200, { pagination });
});

const customers = asyncHandler(async (req, res) => {
  const { items, pagination } = await activityLogService.listCustomerHistory(req.query);
  return success(res, "Đã tải lịch sử khách hàng", items, 200, { pagination });
});

const serviceDetail = asyncHandler(async (req, res) => {
  const data = await activityLogService.getServiceDetail(req.params.id);
  if (!data) throw new AppError("Không tìm thấy lịch hẹn", 404);
  return success(res, "Đã tải chi tiết lịch sử dịch vụ", data);
});

module.exports = {
  list,
  services,
  serviceDetail,
  customers,
};
