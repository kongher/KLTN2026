const AppError = require("../utils/appError");
const { verifyToken } = require("../utils/jwt");
const prisma = require("../config/prisma");
const { isAccountBlocked } = require("../utils/userMapper");

const PASSWORD_CHANGE_EXEMPT = [
  { method: "POST", path: "/api/auth/change-password" },
  { method: "POST", path: "/api/auth/set-initial-password" },
  { method: "GET", path: "/api/auth/me" },
  { method: "POST", path: "/api/auth/logout" },
];

function isPasswordChangeExempt(req) {
  const pathOnly = String(req.originalUrl || req.url || "").split("?")[0];
  return PASSWORD_CHANGE_EXEMPT.some(
    (rule) => rule.method === req.method && rule.path === pathOnly
  );
}

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppError("Vui lòng đăng nhập để tiếp tục", 401);
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError("Vui lòng đăng nhập để tiếp tục", 401);
    }

    const payload = verifyToken(token);

    if (payload.type && payload.type !== "access") {
      throw new AppError("Phiên đăng nhập không hợp lệ", 401);
    }

    if (!payload.userId || !payload.role) {
      throw new AppError("Phiên đăng nhập không hợp lệ", 401);
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { role: true },
    });

    if (!user) {
      throw new AppError("Không tìm thấy tài khoản", 401);
    }

    if (isAccountBlocked(user.status)) {
      throw new AppError("Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.", 403);
    }

    if (user.mustChangePassword && !isPasswordChangeExempt(req)) {
      throw new AppError(
        "Bạn cần đổi mật khẩu trước khi sử dụng hệ thống.",
        403,
        "MUST_CHANGE_PASSWORD"
      );
    }

    req.user = {
      id: user.id,
      userId: user.id,
      role: user.role.name,
      email: user.email,
      status: user.status,
      mustChangePassword: user.mustChangePassword === true,
    };

    next();
  } catch (error) {
    next(error);
  }
}

module.exports = authenticate;
