const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const homeContentService = require("../services/homeContentService");

const getHomeContent = asyncHandler(async (_req, res) => {
  const data = await homeContentService.getHomeContent();
  return success(res, "Đã tải nội dung trang chủ", data);
});

const updateSettings = asyncHandler(async (req, res) => {
  const data = await homeContentService.updateHomeSettings(req.body, req.user);
  return success(res, "Đã cập nhật trang chủ", data);
});

module.exports = { getHomeContent, updateSettings };
