# KLTN2026 — Hệ thống quản lý và đặt lịch dịch vụ Spa

Repository mã nguồn đồ án tốt nghiệp cho hệ thống quản lý và đặt lịch dịch vụ Spa (**Lumina Spa**), gồm hai phân hệ chính `backend/` và `frontend/`.

## 1. Các yêu cầu cơ bản đối với hệ thống

- **Quản lý danh mục & hiển thị:** Xem danh sách dịch vụ, liệu trình, bảng giá, ưu đãi và các trang thông tin tĩnh (chính sách bảo mật, điều khoản sử dụng, tuyển dụng); hỗ trợ Admin cập nhật cấu hình hiển thị trang chủ.
- **Xác thực & phân quyền:** Đăng ký, đăng nhập, xác thực tài khoản và phân quyền theo vai trò (`customer`, `staff`, `admin`).
- **Đặt lịch & điều phối:** Khách hàng đặt lịch theo dịch vụ/khung giờ, theo dõi trạng thái và nhận thông báo; nhân viên xem lịch làm việc và cập nhật trạng thái phục vụ; Admin điều phối tổng thể.
- **Thanh toán & đối soát:** Ghi nhận, thu tiền và cập nhật trạng thái thanh toán gắn với lịch hẹn.
- **Bảo mật, vận hành & kiểm thử:** Mã hóa mật khẩu, không lưu file `.env` hay thông tin nhạy cảm trên Git, cấu trúc rõ ràng để bảo trì và chạy kiểm thử tự động (bộ kiểm thử Playwright được tách riêng).

## 2. Công nghệ phát triển

- **HTML, CSS & JavaScript (kết hợp TypeScript ở frontend):** Xây dựng cấu trúc, giao diện và đảm bảo an toàn kiểu dữ liệu.
- **ReactJS:** Phát triển giao diện người dùng theo component, chia màn hình theo vai trò và tính năng dùng chung.
- **Node.js & Express.js:** Xây dựng backend, định tuyến và RESTful API xử lý nghiệp vụ đặt lịch, phân quyền và cấu hình.
- **MySQL:** Hệ quản trị cơ sở dữ liệu quan hệ lưu trữ người dùng, dịch vụ, lịch hẹn, thanh toán và cấu hình.
- **Prisma ORM:** Định nghĩa schema, migration và thao tác với MySQL từ phía backend.
- **Cloudinary:** Lưu trữ và phân phối hình ảnh/media (banner, ảnh dịch vụ, avatar, thư viện ảnh).

## 3. hướng dẫn  cài đặt và chạy
### Backend
```bash
cd backend
npm install
# Cấu hình biến môi trường trong .env (DATABASE_URL, JWT/auth, Cloudinary...)
npx prisma generate
npx prisma migrate deploy
npm run dev

cd frontend
npm install
# Cấu hình biến môi trường trong .env (API base URL...)
npm run dev
