const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const categoryService = require("../services/categoryService");

const list = asyncHandler(async (req, res) => {
  const data = await categoryService.listCategories({
    role: req.user?.role,
    status: req.query.status,
  });
  return success(res, "Đã tải danh mục", data);
});

const getById = asyncHandler(async (req, res) => {
  const data = await categoryService.getCategoryById(req.params.id, req.user?.role);
  return success(res, "Đã tải danh mục", data);
});

const create = asyncHandler(async (req, res) => {
  const data = await categoryService.createCategory(req.body, req.user);
  return success(res, "Đã tạo danh mục", data, 201);
});

const update = asyncHandler(async (req, res) => {
  const data = await categoryService.updateCategory(req.params.id, req.body, req.user);
  return success(res, "Đã cập nhật danh mục", data);
});

const remove = asyncHandler(async (req, res) => {
  await categoryService.deleteCategory(req.params.id, req.user);
  return success(res, "Đã xóa danh mục");
});

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
