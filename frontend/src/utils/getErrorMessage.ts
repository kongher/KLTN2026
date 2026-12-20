import axios from "axios";

const VIETNAMESE = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const API_MESSAGE_VI: Record<string, string> = {
  "Email already exists": "Email đã được sử dụng",
  "Phone already exists": "Số điện thoại đã được sử dụng",
  "Invalid or expired verification code": "Mã OTP không đúng hoặc đã hết hạn",
  "Please wait before requesting a new code": "Vui lòng đợi trước khi gửi lại mã OTP",
  "Too many verification requests. Please try again later.":
    "Đã vượt giới hạn gửi mã. Vui lòng thử lại sau.",
  "Verification has expired. Please register again to receive a new code.":
    "Phiên xác thực đã hết hạn. Vui lòng đăng ký lại.",
  "Unable to send verification email. Please try again later.":
    "Không thể gửi email xác thực. Vui lòng thử lại sau.",
  "Email service is not available. Please try again later.":
    "Dịch vụ email chưa được cấu hình. Vui lòng thử lại sau.",
  "No account found with this email": "Không tìm thấy tài khoản với email này",
  "Verification has expired. Please request a new code from the forgot password page.":
    "Mã OTP đã hết hạn. Vui lòng gửi lại từ trang quên mật khẩu.",
  "Invalid credentials": "Email/SĐT hoặc mật khẩu không đúng",
  "Account is locked": "Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.",
  "Current password is incorrect": "Mật khẩu hiện tại không chính xác",
  "Current password is required": "Vui lòng nhập mật khẩu hiện tại",
  "Password is required": "Vui lòng nhập mật khẩu",
  "Unauthorized": "Bạn không có quyền thực hiện thao tác này",
  "Forbidden: insufficient permissions": "Bạn không có quyền thực hiện thao tác này",
  "Authentication required": "Vui lòng đăng nhập để tiếp tục",
  "Something went wrong": "Đã xảy ra lỗi. Vui lòng thử lại.",
  "Internal server error": "Đã xảy ra lỗi. Vui lòng thử lại.",
  "Payment failed": "Thanh toán thất bại",
  "Coupon code already exists": "Mã giảm giá đã tồn tại, vui lòng chọn mã khác",
  "Select at least one customer to assign the coupon": "Hãy chọn ít nhất một khách hàng",
  "One or more selected users are not active customers":
    "Một hoặc nhiều tài khoản chọn không phải khách hàng hợp lệ",
  "No customers found for assignment": "Không tìm thấy hồ sơ khách hàng để cấp mã",
  "Start and end dates are required": "Vui lòng nhập ngày bắt đầu và ngày kết thúc",
  "Usage limit must be a positive integer": "Giới hạn lượt dùng phải là số nguyên dương",
  "Database schema is out of date. Run Prisma migrations on the server and restart the backend.":
    "Cơ sở dữ liệu chưa cập nhật migration. Chạy migrate và khởi động lại backend.",
  "Service is in use and cannot be deleted. Set status to INACTIVE instead.":
    "Dịch vụ đang được sử dụng nên không thể xóa. Hãy chuyển sang ngưng hoạt động.",
};

export function toVietnameseMessage(message: string, fallback = "Đã xảy ra lỗi. Vui lòng thử lại.") {
  const trimmed = message.trim();
  if (!trimmed) return fallback;
  if (API_MESSAGE_VI[trimmed]) return API_MESSAGE_VI[trimmed];
  if (
    trimmed === "Network Error" ||
    trimmed.startsWith("timeout") ||
    trimmed === "Failed to fetch"
  ) {
    return "Không thể kết nối máy chủ. Vui lòng thử lại.";
  }
  if (trimmed.startsWith("Request failed with status code")) return fallback;
  if (/[A-Za-z]/.test(trimmed) && !VIETNAMESE.test(trimmed)) return fallback;
  return trimmed;
}

export function getErrorMessage(error: unknown, fallback = "Có lỗi xảy ra") {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return "Không thể kết nối máy chủ. Vui lòng thử lại.";
    }
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.trim()) {
      return toVietnameseMessage(message, fallback);
    }
    if (error.message) return toVietnameseMessage(error.message, fallback);
  }

  if (error instanceof Error && error.message) {
    return toVietnameseMessage(error.message, fallback);
  }

  return fallback;
}
