const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const inboxNotificationService = require("../services/inboxNotificationService");

const unreadCount = asyncHandler(async (req, res) => {
  const count = await inboxNotificationService.countUnread(req.user.userId);
  return success(res, "Đã tải số thông báo chưa đọc", { count });
});

const list = asyncHandler(async (req, res) => {
  const { items, pagination, unreadCount: unread } = await inboxNotificationService.listInbox(
    req.user.userId,
    req.query
  );
  return success(res, "Đã tải hộp thư", items, 200, { pagination, unreadCount: unread });
});

const getById = asyncHandler(async (req, res) => {
  const data = await inboxNotificationService.getInboxItem(req.user.userId, req.params.id);
  return success(res, "Đã tải thông báo", data);
});

const read = asyncHandler(async (req, res) => {
  const data = await inboxNotificationService.markRead(req.user.userId, req.params.id);
  return success(res, "Đã đánh dấu đã đọc", data);
});

const readAll = asyncHandler(async (req, res) => {
  const data = await inboxNotificationService.markAllRead(req.user.userId);
  return success(res, "Đã đánh dấu tất cả là đã đọc", data);
});

module.exports = {
  unreadCount,
  list,
  getById,
  read,
  readAll,
};