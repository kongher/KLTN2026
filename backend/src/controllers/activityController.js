const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const AppError = require("../utils/appError");
const activityLogService = require("../services/activityLogService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await activityLogService.listLogs(req.query);
  return success(res, "Activity logs fetched", items, 200, { pagination });
});

const services = asyncHandler(async (req, res) => {
  const { items, pagination } = await activityLogService.listCompletedServices(req.query);
  return success(res, "Service history fetched", items, 200, { pagination });
});

const customers = asyncHandler(async (req, res) => {
  const { items, pagination } = await activityLogService.listCustomerHistory(req.query);
  return success(res, "Customer history fetched", items, 200, { pagination });
});

const serviceDetail = asyncHandler(async (req, res) => {
  const data = await activityLogService.getServiceDetail(req.params.id);
  if (!data) throw new AppError("Booking not found", 404);
  return success(res, "Service history detail", data);
});

module.exports = {
  list,
  services,
  serviceDetail,
  customers,
};
