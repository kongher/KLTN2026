const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const statsService = require("../services/statsService");

const staffStats = asyncHandler(async (req, res) => {
  const data = await statsService.getStaffStats(req.user.userId, req.query);
  return success(res, "Đã tải thống kê nhân viên", data);
});

const adminSummary = asyncHandler(async (req, res) => {
  const data = await statsService.getAdminSummary(req.query);
  return success(res, "Đã tải tổng hợp doanh thu", data);
});

const exportReport = asyncHandler(async (req, res) => {
  const { buffer, filename } = await statsService.exportReport(req.query);
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  return res.send(buffer);
});

module.exports = {
  staffStats,
  adminSummary,
  exportReport,
};
