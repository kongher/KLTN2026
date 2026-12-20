function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || 500;
  let message = err.message || "Đã xảy ra lỗi. Vui lòng thử lại.";

  if (err.code === "P2002") {
    statusCode = 409;
    const fields = err.meta?.target || [];
    if (fields.includes("email")) {
      message = "Email đã được sử dụng";
    } else if (fields.includes("phone")) {
      message = "Số điện thoại đã được sử dụng";
    } else if (fields.includes("code")) {
      message = "Mã giảm giá đã tồn tại, vui lòng nhập mã khác";
    } else {
      message = "Dữ liệu bị trùng";
    }
  }

  if (err.code === "P2021" || err.code === "P2022") {
    statusCode = 503;
    message =
      "Cơ sở dữ liệu chưa cập nhật. Hãy chạy migration và khởi động lại máy chủ.";
  }

  if (err.code === "P2003") {
    statusCode = 400;
    message = "Không tìm thấy dữ liệu liên quan";
  }

  if (statusCode >= 500 && !err.isOperational) {
    console.error(err);
  } else if (statusCode >= 500) {
    console.error(`[operational ${statusCode}]`, message);
  }

  const schemaOutOfDate = err.code === "P2021" || err.code === "P2022";
  const clientMessage =
    err.isOperational || statusCode < 500 || schemaOutOfDate ? message : "Đã xảy ra lỗi. Vui lòng thử lại.";

  const payload = {
    success: false,
    message: clientMessage,
  };

  if (err.code && typeof err.code === "string") {
    payload.code = err.code;
  }

  if (Array.isArray(err.affectedBookings)) {
    payload.affectedBookings = err.affectedBookings;
  }

  return res.status(statusCode).json(payload);
}

function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    message: "Không tìm thấy đường dẫn",
  });
}

module.exports = {
  errorHandler,
  notFoundHandler,
};
