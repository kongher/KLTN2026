# Spa Management — Frontend

Ứng dụng giao diện quản lý spa xây dựng bằng React, TypeScript và Vite.

## Cấu trúc chính
- `src/pages/`: Các màn hình theo vai trò (`admin/`, `staff/`, `customer/`) và trang dùng chung (`promotions/`, `home/`, `inbox/`, `profile/`, `auth/`).
- `src/components/`: Các thành phần giao diện tái sử dụng (bao gồm `staff/` và các component chung).
- `src/contexts/`, `src/hooks/`, `src/utils/`: Trạng thái, hook và hàm tiện ích (như chuẩn hóa cấu hình trang chủ).

## Cài đặt & chạy
```bash
npm install
npm run dev