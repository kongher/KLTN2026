import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SpaDateField } from "../../components/SpaDateTimeField";
import {
  fetchActivityLogs,
  fetchCustomerHistory,
  fetchServiceHistory,
  fetchServiceHistoryDetail,
  type ActivityLog,
  type CustomerHistoryItem,
  type ServiceHistoryDetail,
  type ServiceHistoryItem,
} from "../../services/activityService";
import { fetchServices } from "../../services/catalogService";
import { fetchStaffList } from "../../services/staffService";
import type { BookingPaymentStatus, BookingStatus } from "../../types/booking";
import type { Pagination } from "../../types/service";
import type { StaffMember } from "../../types/staff";
import type { SpaService } from "../../types/service";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import {
  BOOKING_PAYMENT_STATUS_LABEL,
  BOOKING_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  SCHEDULE_STATUS_LABEL,
  formatDateWithWeekday,
} from "../../utils/statusLabels";

type Tab = "services" | "schedules" | "customers" | "admin";

const TABS: { id: Tab; label: string }[] = [
  { id: "services", label: "Lịch sử dịch vụ" },
  { id: "schedules", label: "Lịch sử lịch làm việc" },
  { id: "customers", label: "Lịch sử khách hàng" },
  { id: "admin", label: "Lịch sử quản trị" },
];

const ACTION_LABEL: Record<string, string> = {
  SCHEDULE_CREATE: "Tạo lịch",
  SCHEDULE_UPDATE: "Sửa lịch",
  SCHEDULE_DELETE: "Hủy lịch",
  SCHEDULE_STATUS: "Đổi trạng thái lịch",
  SCHEDULE_REPEAT: "Xếp lịch lặp",
  STAFF_CREATE: "Thêm nhân viên",
  STAFF_UPDATE: "Sửa nhân viên",
  STAFF_LOCK: "Khóa nhân viên",
  STAFF_UNLOCK: "Mở khóa nhân viên",
  STAFF_DELETE: "Xóa nhân viên",
  STAFF_ASSIGN_SERVICES: "Phân công dịch vụ",
  STAFF_UNASSIGN_SERVICES: "Gỡ phân công dịch vụ",
  CUSTOMER_UPDATE: "Sửa hồ sơ",
  CUSTOMER_LOCK: "Khóa tài khoản",
  CUSTOMER_UNLOCK: "Mở khóa tài khoản",
  CUSTOMER_DELETE: "Xóa tài khoản",
  SERVICE_CREATE: "Thêm dịch vụ",
  SERVICE_UPDATE: "Sửa dịch vụ",
  SERVICE_DELETE: "Ẩn hoặc xóa dịch vụ",
  CATEGORY_CREATE: "Thêm danh mục",
  CATEGORY_UPDATE: "Sửa danh mục",
  CATEGORY_DELETE: "Xóa danh mục",
  EMAIL_CHANGE: "Đổi email",
  PASSWORD_RESET: "Đặt lại mật khẩu",
  PASSWORD_CHANGE: "Đổi mật khẩu",
  COUPON_CREATE: "Tạo khuyến mãi",
  COUPON_UPDATE: "Sửa khuyến mãi",
  COUPON_REVOKE: "Thu hồi khuyến mãi",
  SETTINGS_UPDATE: "Đổi cài đặt",
  PAYMENT_RECORD: "Ghi nhận thanh toán",
  PAYMENT_ADJUST: "Điều chỉnh giao dịch",
};

const GROUP_LABEL: Record<string, string> = {
  STAFF: "Nhân viên",
  SERVICE: "Dịch vụ",
  COUPON: "Khuyến mãi",
  SETTINGS: "Cài đặt",
  ACCOUNT: "Tài khoản",
  CUSTOMER: "Khách hàng",
  SCHEDULE: "Lịch làm việc",
  ACCOUNT_CUSTOMER: "Tài khoản",
  PROFILE: "Hồ sơ",
};

const FIELD_LABEL: Record<string, string> = {
  staffName: "Nhân viên",
  date: "Ngày",
  dates: "Các ngày",
  startTime: "Bắt đầu",
  endTime: "Kết thúc",
  status: "Trạng thái",
  name: "Tên",
  email: "Email",
  phone: "Số điện thoại",
  avatar: "Ảnh đại diện",
  specialization: "Chuyên môn",
  accountStatus: "Tài khoản",
  gender: "Giới tính",
  dateOfBirth: "Ngày sinh",
  role: "Vai trò",
  services: "Dịch vụ",
  code: "Mã",
  price: "Giá",
  duration: "Thời lượng",
  address: "Địa chỉ",
  amount: "Số tiền",
  method: "Phương thức",
  paymentStatus: "Thanh toán",
  paidAmount: "Đã thanh toán",
  remainingAmount: "Còn lại",
  note: "Ghi chú",
  reason: "Lý do",
  bankVerified: "Đã kiểm tra chuyển khoản",
  categoryId: "Danh mục",
  value: "Giá trị",
  skipped: "Ngày bỏ qua",
};

function formatWhen(value: string) {
  return new Date(value).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour12: false,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatSnapshot(data: Record<string, unknown> | null) {
  if (!data) return "Không có dữ liệu trước đó";
  const lines = Object.entries(data).map(([key, value]) => {
    let text = "—";
    if (Array.isArray(value)) text = value.length ? value.join(", ") : "Không có";
    else if (typeof value === "boolean") text = value ? "Có" : "Không";
    else if (value != null && value !== "") text = String(value);
    if (key === "status" && typeof value === "string" && value in SCHEDULE_STATUS_LABEL) {
      text = SCHEDULE_STATUS_LABEL[value as keyof typeof SCHEDULE_STATUS_LABEL];
    }
    if (key === "status" && typeof value === "string" && value in BOOKING_STATUS_LABEL) {
      text = BOOKING_STATUS_LABEL[value as BookingStatus];
    }
    if (key === "date" && typeof value === "string") text = formatDateWithWeekday(value);
    if ((key === "price" || key === "amount" || key === "paidAmount" || key === "remainingAmount" || key === "value") && typeof value === "number") {
      text = formatPrice(value);
    }
    if (key === "method" && typeof value === "string") text = PAYMENT_METHOD_LABEL[value] || value;
    if (key === "paymentStatus" && typeof value === "string" && value in BOOKING_PAYMENT_STATUS_LABEL) {
      text = BOOKING_PAYMENT_STATUS_LABEL[value as BookingPaymentStatus];
    }
    return `${FIELD_LABEL[key] || key}: ${text}`;
  });
  return lines.join("\n");
}

function shiftText(data: Record<string, unknown> | null) {
  if (!data?.startTime || !data?.endTime) return "";
  return `${data.startTime}–${data.endTime}`;
}

function scheduleChange(log: ActivityLog) {
  const before = shiftText(log.beforeData);
  const after = shiftText(log.afterData);
  if (before && after && before !== after) return `${before} → ${after}`;
  if (log.action === "SCHEDULE_REPEAT" && Array.isArray(log.afterData?.dates)) {
    return `${log.afterData.dates.length} ngày · ${after}`;
  }
  return log.summary;
}

function scheduleStaff(log: ActivityLog) {
  const data = log.afterData || log.beforeData;
  return typeof data?.staffName === "string" && data.staffName ? data.staffName : log.targetLabel;
}

function scheduleDate(log: ActivityLog) {
  const data = log.afterData || log.beforeData;
  if (typeof data?.date === "string") return formatDateWithWeekday(data.date);
  if (Array.isArray(data?.dates) && data.dates.length) return `${data.dates.length} ngày`;
  return "—";
}

function paymentClass(status: BookingPaymentStatus) {
  if (status === "PAID") return "bg-green-100 text-green-700";
  if (status === "PARTIALLY_PAID") return "bg-amber-100 text-amber-800";
  if (status === "REFUNDED" || status === "PARTIALLY_REFUNDED") return "bg-sky-100 text-sky-700";
  return "bg-black/5 text-spa-muted";
}

function statusClass(status: BookingStatus) {
  if (status === "COMPLETED") return "bg-green-100 text-green-700";
  if (status === "IN_PROGRESS") return "bg-sky-100 text-sky-800";
  if (status === "CONFIRMED") return "bg-spa-primary/10 text-spa-primary";
  if (status === "PENDING" || status === "PENDING_PAYMENT") return "bg-amber-50 text-amber-800";
  if (status === "CANCELLED" || status === "NO_SHOW" || status === "REJECTED") return "bg-rose-50 text-rose-700";
  return "bg-black/5 text-spa-muted";
}

export default function AdminActivity() {
  const [tab, setTab] = useState<Tab>("services");
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [staffId, setStaffId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("ALL");
  const [bookingStatus, setBookingStatus] = useState("ALL");
  const [group, setGroup] = useState("ALL");
  const [action, setAction] = useState("ALL");
  const [staffOptions, setStaffOptions] = useState<StaffMember[]>([]);
  const [serviceOptions, setServiceOptions] = useState<SpaService[]>([]);
  const [services, setServices] = useState<ServiceHistoryItem[]>([]);
  const [customerRows, setCustomerRows] = useState<CustomerHistoryItem[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [openLog, setOpenLog] = useState<ActivityLog | CustomerHistoryItem | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ServiceHistoryDetail | null>(null);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    void fetchStaffList({ limit: 50, page: 1 }).then((result) => setStaffOptions(result.data)).catch(() => undefined);
    void fetchServices({ limit: 50, page: 1, status: "ALL" }).then((result) => setServiceOptions(result.data)).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!detailId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailError("");
    void fetchServiceHistoryDetail(detailId)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) setDetailError(getErrorMessage(err, "Không tải được chi tiết lịch"));
      });
    return () => {
      cancelled = true;
    };
  }, [detailId]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (tab === "services") {
          const result = await fetchServiceHistory({
            page,
            limit: 10,
            from: from || undefined,
            to: to || undefined,
            search: search || undefined,
            staffId: staffId || undefined,
            serviceId: serviceId || undefined,
            paymentStatus,
            status: bookingStatus,
          });
          if (!cancelled) {
            setServices(result.data);
            setLogs([]);
            setCustomerRows([]);
            setPagination(result.pagination);
          }
        } else if (tab === "customers") {
          const result = await fetchCustomerHistory({
            page,
            limit: 10,
            from: from || undefined,
            to: to || undefined,
            search: search || undefined,
            group,
          });
          if (!cancelled) {
            setCustomerRows(result.data);
            setServices([]);
            setLogs([]);
            setPagination(result.pagination);
          }
        } else {
          const result = await fetchActivityLogs({
            page,
            limit: 10,
            scope: tab === "admin" ? "admin" : undefined,
            category: tab === "schedules" ? "SCHEDULE" : tab === "admin" ? group : undefined,
            action: tab === "schedules" ? action : undefined,
            search: search || undefined,
            from: from || undefined,
            to: to || undefined,
          });
          if (!cancelled) {
            setLogs(result.data);
            setServices([]);
            setCustomerRows([]);
            setPagination(result.pagination);
          }
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được lịch sử"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [tab, page, from, to, search, staffId, serviceId, paymentStatus, bookingStatus, group, action]);

  function changeTab(next: Tab) {
    setTab(next);
    setPage(1);
    setGroup("ALL");
    setAction("ALL");
    setOpenLog(null);
    setDetailId(null);
    setError("");
  }

  const hint =
    tab === "services"
      ? "Toàn bộ lịch đặt dịch vụ. Trạng thái lịch và thanh toán được theo dõi riêng. Bấm mã lịch hoặc Xem để mở chi tiết."
      : tab === "schedules"
        ? "Chỉ ghi thay đổi lịch làm việc của nhân viên. Lịch đặt của khách không nằm ở mục này."
        : tab === "customers"
          ? "Tài khoản, hồ sơ và tóm tắt sử dụng dịch vụ. Chi tiết thanh toán nằm ở lịch sử dịch vụ."
          : "Thao tác quản lý nhân viên, dịch vụ, khuyến mãi, tài khoản nhân sự và cài đặt. Hồ sơ khách nằm ở lịch sử khách hàng để không ghi trùng.";

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Quản trị</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Lịch sử hoạt động</h2>
        <p className="mt-2 max-w-3xl text-sm text-spa-muted">{hint}</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => changeTab(item.id)}
            className={`rounded-full px-4 py-2 text-sm ${tab === item.id ? "bg-spa-primary text-white" : "bg-spa-white text-spa-muted shadow-sm"}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SpaDateField compact label="Từ ngày" placeholder="Từ ngày" value={from} onChange={(value) => { setFrom(value); setPage(1); }} />
        <SpaDateField compact label="Đến ngày" placeholder="Đến ngày" value={to} onChange={(value) => { setTo(value); setPage(1); }} />
        <input
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          placeholder={
            tab === "services"
              ? "Mã lịch, khách, nhân viên, dịch vụ"
              : tab === "customers"
                ? "Tên, số điện thoại hoặc email"
                : "Người thực hiện hoặc nội dung"
          }
          className="min-w-56 rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm"
        />
        {tab === "services" ? (
          <>
            <select value={bookingStatus} onChange={(event) => { setBookingStatus(event.target.value); setPage(1); }} className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm">
              <option value="ALL">Mọi trạng thái lịch</option>
              {Object.entries(BOOKING_STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select value={paymentStatus} onChange={(event) => { setPaymentStatus(event.target.value); setPage(1); }} className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm">
              <option value="ALL">Mọi thanh toán</option>
              {Object.entries(BOOKING_PAYMENT_STATUS_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select value={staffId} onChange={(event) => { setStaffId(event.target.value); setPage(1); }} className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm">
              <option value="">Tất cả nhân viên</option>
              {staffOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setPage(1); }} className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm">
              <option value="">Tất cả dịch vụ</option>
              {serviceOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </>
        ) : null}
        {tab === "schedules" ? (
          <select value={action} onChange={(event) => { setAction(event.target.value); setPage(1); }} className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm">
            <option value="ALL">Mọi thao tác</option>
            <option value="SCHEDULE_CREATE">Tạo lịch</option>
            <option value="SCHEDULE_UPDATE">Sửa lịch</option>
            <option value="SCHEDULE_DELETE">Hủy lịch</option>
            <option value="SCHEDULE_STATUS">Ngày nghỉ hoặc tạm ngưng</option>
            <option value="SCHEDULE_REPEAT">Lịch lặp</option>
          </select>
        ) : null}
        {tab === "customers" ? (
          <select value={group} onChange={(event) => { setGroup(event.target.value); setPage(1); }} className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm">
            <option value="ALL">Mọi hoạt động</option>
            <option value="ACCOUNT">Tài khoản</option>
            <option value="PROFILE">Hồ sơ</option>
            <option value="SERVICE">Sử dụng dịch vụ</option>
          </select>
        ) : null}
        {tab === "admin" ? (
          <select value={group} onChange={(event) => { setGroup(event.target.value); setPage(1); }} className="rounded-xl border border-black/10 bg-spa-white px-3 py-2 text-sm">
            <option value="ALL">Mọi nhóm</option>
            <option value="ACCOUNT">Tài khoản</option>
            <option value="STAFF">Nhân viên</option>
            <option value="SERVICE">Dịch vụ</option>
            <option value="COUPON">Khuyến mãi</option>
            <option value="SETTINGS">Cài đặt</option>
          </select>
        ) : null}
      </div>

      {error ? <p className="mb-3 text-sm text-rose-700">{error}</p> : null}
      {loading ? <p className="mb-3 text-sm text-spa-muted">Đang tải...</p> : null}

      {tab === "services" ? (
        <ServiceTable rows={services} onOpen={setDetailId} />
      ) : null}
      {tab === "customers" ? (
        <CustomerTable
          rows={customerRows}
          onOpen={(row) => setOpenLog(row)}
          onBooking={setDetailId}
        />
      ) : null}
      {tab === "schedules" || tab === "admin" ? (
        <LogTable tab={tab} rows={logs} onOpen={setOpenLog} />
      ) : null}

      {!loading && pagination && pagination.total === 0 ? (
        <p className="px-4 py-6 text-center text-sm text-spa-muted">
          {tab === "services"
            ? "Không có lịch đặt trong bộ lọc này."
            : tab === "customers"
              ? "Không có hoạt động khách hàng trong bộ lọc này."
              : "Chưa có thao tác nào trong bộ lọc này."}
        </p>
      ) : null}

      {pagination && pagination.totalPages > 1 ? (
        <div className="mt-4 flex justify-center gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-full border bg-spa-white px-4 py-2 disabled:opacity-50">Trước</button>
          <span className="py-2">{pagination.page}/{pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-full border bg-spa-white px-4 py-2 disabled:opacity-50">Sau</button>
        </div>
      ) : null}

      {openLog ? (
        <LogDialog
          title={"activity" in openLog ? ACTION_LABEL[openLog.activity] || openLog.activity : ACTION_LABEL[openLog.action] || openLog.action}
          when={"at" in openLog ? openLog.at : openLog.createdAt}
          actor={openLog.actorName}
          group={"group" in openLog ? GROUP_LABEL[openLog.group] : GROUP_LABEL[openLog.category]}
          target={"content" in openLog ? openLog.content : openLog.targetLabel}
          summary={"summary" in openLog ? openLog.summary : openLog.content}
          beforeData={openLog.beforeData}
          afterData={openLog.afterData}
          bookingId={"bookingId" in openLog ? openLog.bookingId : null}
          onOpenBooking={setDetailId}
          onClose={() => setOpenLog(null)}
        />
      ) : null}

      {detailId ? (
        <ServiceDialog
          detail={detail}
          error={detailError}
          onClose={() => setDetailId(null)}
        />
      ) : null}
    </section>
  );
}

function ServiceTable({ rows, onOpen }: { rows: ServiceHistoryItem[]; onOpen: (id: string) => void }) {
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-black/5 text-spa-muted">
          <tr>
            <th className="px-4 py-3">Mã lịch</th>
            <th className="px-4 py-3">Khách hàng</th>
            <th className="px-4 py-3">Nhân viên</th>
            <th className="px-4 py-3">Dịch vụ</th>
            <th className="px-4 py-3">Ngày giờ</th>
            <th className="px-4 py-3">Giá</th>
            <th className="px-4 py-3">Thanh toán</th>
            <th className="px-4 py-3">Trạng thái</th>
            <th className="px-4 py-3">Đánh giá</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-black/5">
              <td className="px-4 py-3">
                <button type="button" className="font-medium text-spa-primary" onClick={() => onOpen(row.id)}>{row.bookingCode}</button>
              </td>
              <td className="px-4 py-3">
                <Link to={`/admin/customers/${row.customerId}`} className="hover:underline">{row.customerName}</Link>
                <p className="text-xs text-spa-muted">{row.customerPhone}</p>
              </td>
              <td className="px-4 py-3">{row.staffName}</td>
              <td className="px-4 py-3">{row.serviceName}</td>
              <td className="px-4 py-3 whitespace-nowrap">
                {formatDateWithWeekday(row.date)}
                <span className="block text-xs text-spa-muted">{row.startTime} - {row.endTime}</span>
              </td>
              <td className="px-4 py-3">{formatPrice(row.totalPrice)}</td>
              <td className="px-4 py-3">
                <span className={`rounded-full px-3 py-1 text-xs ${paymentClass(row.paymentStatus)}`}>
                  {BOOKING_PAYMENT_STATUS_LABEL[row.paymentStatus]}
                </span>
              </td>
              <td className="px-4 py-3">
                <span className={`rounded-full px-3 py-1 text-xs ${statusClass(row.status)}`}>
                  {BOOKING_STATUS_LABEL[row.status]}
                </span>
              </td>
              <td className="px-4 py-3">
                {row.review ? `${row.review.rating}/5` : <span className="text-spa-muted">Chưa đánh giá</span>}
              </td>
              <td className="px-4 py-3">
                <button type="button" className="text-spa-primary" onClick={() => onOpen(row.id)}>Xem</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CustomerTable({
  rows,
  onOpen,
  onBooking,
}: {
  rows: CustomerHistoryItem[];
  onOpen: (row: CustomerHistoryItem) => void;
  onBooking: (id: string) => void;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-black/5 text-spa-muted">
          <tr>
            <th className="px-4 py-3">Thời gian</th>
            <th className="px-4 py-3">Khách hàng</th>
            <th className="px-4 py-3">Hoạt động</th>
            <th className="px-4 py-3">Nội dung</th>
            <th className="px-4 py-3">Người thực hiện</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-black/5">
              <td className="px-4 py-3 whitespace-nowrap">{formatWhen(row.at)}</td>
              <td className="px-4 py-3">
                <Link to={`/admin/customers/${row.customerId}`} className="font-medium text-spa-dark hover:underline">{row.customerName}</Link>
                <p className="text-xs text-spa-muted">{row.customerPhone}</p>
              </td>
              <td className="px-4 py-3">{ACTION_LABEL[row.activity] || row.activity}</td>
              <td className="px-4 py-3">
                {row.content}
                {row.bookingId ? (
                  <button type="button" className="mt-1 block text-xs text-spa-primary" onClick={() => onBooking(row.bookingId || "")}>
                    Xem lịch {row.bookingCode}
                  </button>
                ) : null}
              </td>
              <td className="px-4 py-3">{row.actorName}</td>
              <td className="px-4 py-3">
                <button type="button" className="text-spa-primary" onClick={() => onOpen(row)}>Chi tiết</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LogTable({ tab, rows, onOpen }: { tab: Tab; rows: ActivityLog[]; onOpen: (row: ActivityLog) => void }) {
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto rounded-2xl bg-spa-white shadow-sm">
      <table className="min-w-full text-left text-sm">
        <thead className="border-b border-black/5 text-spa-muted">
          <tr>
            <th className="px-4 py-3">Thời gian</th>
            <th className="px-4 py-3">Người thực hiện</th>
            {tab === "schedules" ? <th className="px-4 py-3">Nhân viên</th> : <th className="px-4 py-3">Nhóm</th>}
            <th className="px-4 py-3">Thao tác</th>
            {tab === "schedules" ? <th className="px-4 py-3">Ngày làm việc</th> : <th className="px-4 py-3">Đối tượng</th>}
            <th className="px-4 py-3">Nội dung</th>
            <th className="px-4 py-3"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((log) => (
            <tr key={log.id} className="border-t border-black/5">
              <td className="px-4 py-3 whitespace-nowrap">{formatWhen(log.createdAt)}</td>
              <td className="px-4 py-3">
                <p className="font-medium text-spa-dark">{log.actorName}</p>
                <p className="text-xs text-spa-muted">{log.actorEmail || ""}</p>
              </td>
              <td className="px-4 py-3">{tab === "schedules" ? scheduleStaff(log) : GROUP_LABEL[log.category] || log.category}</td>
              <td className="px-4 py-3">{ACTION_LABEL[log.action] || log.action}</td>
              <td className="px-4 py-3">{tab === "schedules" ? scheduleDate(log) : log.targetLabel}</td>
              <td className="px-4 py-3">{tab === "schedules" ? scheduleChange(log) : log.summary}</td>
              <td className="px-4 py-3">
                <button type="button" className="text-spa-primary" onClick={() => onOpen(log)}>Chi tiết</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LogDialog({
  title,
  when,
  actor,
  group,
  target,
  summary,
  beforeData,
  afterData,
  bookingId,
  onOpenBooking,
  onClose,
}: {
  title: string;
  when: string;
  actor: string;
  group?: string;
  target: string;
  summary: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  bookingId: string | null;
  onOpenBooking: (id: string) => void;
  onClose: () => void;
}) {
  const reason = typeof afterData?.reason === "string" ? afterData.reason : "";
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-spa-dark/40 p-4">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-spa-white p-6 shadow-xl">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">{group || "Chi tiết"}</p>
        <h3 className="mt-1 text-xl font-semibold text-spa-dark">{title}</h3>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-spa-muted">Người thực hiện</dt><dd>{actor}</dd></div>
          <div><dt className="text-spa-muted">Thời gian</dt><dd>{formatWhen(when)}</dd></div>
          <div className="sm:col-span-2"><dt className="text-spa-muted">Nội dung</dt><dd>{summary || target}</dd></div>
          {reason ? (
            <div className="sm:col-span-2"><dt className="text-spa-muted">Lý do</dt><dd>{reason}</dd></div>
          ) : group === "Lịch làm việc" ? (
            <div className="sm:col-span-2"><dt className="text-spa-muted">Lý do</dt><dd>Không có lý do được ghi nhận.</dd></div>
          ) : null}
        </dl>
        {beforeData || afterData ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl bg-spa-bg p-3">
            <p className="text-xs uppercase tracking-wide text-spa-muted">Trước</p>
            <p className="mt-2 whitespace-pre-line text-sm">{formatSnapshot(beforeData)}</p>
          </div>
          <div className="rounded-2xl bg-spa-bg p-3">
            <p className="text-xs uppercase tracking-wide text-spa-muted">Sau</p>
            <p className="mt-2 whitespace-pre-line text-sm">{afterData ? formatSnapshot(afterData) : "Không còn dữ liệu sau thao tác"}</p>
          </div>
        </div>
        ) : null}
        {bookingId ? (
          <button type="button" className="mt-4 text-sm text-spa-primary" onClick={() => onOpenBooking(bookingId)}>
            Mở chi tiết trong lịch sử dịch vụ
          </button>
        ) : null}
        <div className="mt-5 flex justify-end">
          <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}

function ServiceDialog({
  detail,
  error,
  onClose,
}: {
  detail: ServiceHistoryDetail | null;
  error: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-spa-dark/40 p-4">
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-spa-white p-6 shadow-xl">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Lịch sử dịch vụ</p>
        <h3 className="mt-1 text-xl font-semibold text-spa-dark">{detail?.bookingCode || "Chi tiết lịch hẹn"}</h3>
        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
        {!detail && !error ? <p className="mt-3 text-sm text-spa-muted">Đang tải...</p> : null}
        {detail ? (
          <div className="mt-4 space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <span className={`rounded-full px-3 py-1 text-xs ${statusClass(detail.status)}`}>{BOOKING_STATUS_LABEL[detail.status]}</span>
              <span className={`rounded-full px-3 py-1 text-xs ${paymentClass(detail.paymentStatus)}`}>{BOOKING_PAYMENT_STATUS_LABEL[detail.paymentStatus]}</span>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-spa-muted">Khách hàng</dt>
                <dd>
                  <Link to={`/admin/customers/${detail.customerId}`} className="text-spa-primary hover:underline">{detail.customerName}</Link>
                  <span className="block text-spa-muted">{detail.customerPhone} · {detail.customerEmail}</span>
                </dd>
              </div>
              <div>
                <dt className="text-spa-muted">Dịch vụ và nhân viên</dt>
                <dd>{detail.serviceName}<span className="block text-spa-muted">{detail.staffName}</span></dd>
              </div>
              <div>
                <dt className="text-spa-muted">Thời gian</dt>
                <dd>{formatDateWithWeekday(detail.date)} · {detail.startTime} - {detail.endTime}</dd>
              </div>
              <div>
                <dt className="text-spa-muted">Thanh toán</dt>
                <dd>{detail.paymentMethod ? PAYMENT_METHOD_LABEL[detail.paymentMethod] || detail.paymentMethod : "Chưa chọn"}</dd>
              </div>
              <div><dt className="text-spa-muted">Giá gốc</dt><dd>{formatPrice(detail.originalPrice)}</dd></div>
              <div><dt className="text-spa-muted">Giảm giá</dt><dd>{formatPrice(detail.discount)}</dd></div>
              <div><dt className="text-spa-muted">Tổng tiền</dt><dd>{formatPrice(detail.totalPrice)}</dd></div>
              <div><dt className="text-spa-muted">Đã thanh toán / còn nợ</dt><dd>{formatPrice(detail.paidAmount)} · {formatPrice(detail.remainingAmount)}</dd></div>
            </dl>
            <p className="text-spa-muted">
              Tổng chi tiêu thực tế của khách, không tính lịch đã hủy hoặc khoản chưa thành công: {formatPrice(detail.customerSpent)}
            </p>
            <div>
              <p className="text-spa-muted">Khuyến mãi</p>
              <p>{detail.promotion ? `${detail.promotion.name} (${detail.promotion.code})` : "Không áp dụng"}</p>
            </div>
            <div>
              <p className="text-spa-muted">Đánh giá</p>
              <p>{detail.review ? `${detail.review.rating}/5${detail.review.comment ? ` · ${detail.review.comment}` : ""}` : "Chưa đánh giá"}</p>
            </div>
            <div>
              <p className="text-spa-muted">Các lần thanh toán</p>
              {detail.payments.length === 0 ? <p>Chưa có giao dịch.</p> : (
                <ul className="mt-2 space-y-2">
                  {detail.payments.map((payment) => (
                    <li key={payment.id} className="rounded-xl bg-spa-bg px-3 py-2">
                      {formatPrice(payment.amount)} · {PAYMENT_METHOD_LABEL[payment.method] || payment.method} · {payment.status === "SUCCESS" ? "Thành công" : payment.status}
                      <span className="block text-xs text-spa-muted">{payment.recordedBy || "Hệ thống"} · {formatWhen(payment.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
        <div className="mt-5 flex justify-end">
          <button type="button" className="rounded-full border px-4 py-2 text-sm" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}
