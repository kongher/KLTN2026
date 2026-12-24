import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Avatar from "../../components/Avatar";
import BookingAuthModal from "../../components/BookingAuthModal";
import { useAuth } from "../../contexts/useAuth";
import { useSpaPaths } from "../../hooks/useSpaPaths";
import {
  createBooking,
  fetchAvailableSlots,
  fetchAvailableStaff,
} from "../../services/bookingService";
import { fetchService, fetchServices } from "../../services/catalogService";
import type { AvailableSlot, BookingStaff } from "../../types/booking";
import type { SpaService } from "../../types/service";
import {
  applyBookingCoupon,
  fetchAvailableBookingCoupons,
} from "../../services/couponService";
import type { ApplyCouponResult, AvailableBookingCoupon } from "../../types/coupon";
import { formatDuration, formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/getErrorMessage";
import {
  beginResumeSubmit,
  clearPendingBooking,
  readPendingBooking,
  savePendingBooking,
} from "../../utils/pendingBooking";

const STEPS = ["Dịch vụ", "Nhân viên", "Ngày", "Giờ", "Xác nhận"] as const;

function formatTime(value: string) {
  return value.slice(0, 5);
}

function todayLocal() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function BookingWizard() {
  const { user } = useAuth();
  const paths = useSpaPaths();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const presetServiceId = params.get("serviceId") || "";
  const presetStaffId = params.get("staffId") || "";
  const resumeRequested = params.get("resume") === "1";
  const submitLock = useRef(false);
  const draftRef = useRef({
    serviceId: "",
    staffId: "",
    bookingDate: "",
    startTime: "",
    note: "",
    customerCouponId: undefined as string | undefined,
  });
  const pendingDraft = readPendingBooking();
  const restorePending = Boolean(pendingDraft && (resumeRequested || !presetServiceId));

  const [step, setStep] = useState(() => {
    if (restorePending) return 4;
    if (presetServiceId) return 1;
    return 0;
  });
  const [services, setServices] = useState<SpaService[]>([]);
  const [serviceId, setServiceId] = useState(() =>
    restorePending && pendingDraft ? pendingDraft.serviceId : presetServiceId
  );
  const [selectedService, setSelectedService] = useState<SpaService | null>(null);
  const [staffList, setStaffList] = useState<BookingStaff[]>([]);
  const [staffId, setStaffId] = useState(() =>
    restorePending && pendingDraft ? pendingDraft.staffId : presetStaffId
  );
  const [bookingDate, setBookingDate] = useState(() =>
    restorePending && pendingDraft ? pendingDraft.bookingDate : todayLocal()
  );
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [startTime, setStartTime] = useState(() =>
    restorePending && pendingDraft ? pendingDraft.startTime : ""
  );
  const [note, setNote] = useState(() => (restorePending && pendingDraft ? pendingDraft.note : ""));
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [availableCoupons, setAvailableCoupons] = useState<AvailableBookingCoupon[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<ApplyCouponResult | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [trackedPresetServiceId, setTrackedPresetServiceId] = useState(presetServiceId);

  if (presetServiceId && presetServiceId !== trackedPresetServiceId && !resumeRequested) {
    setTrackedPresetServiceId(presetServiceId);
    setServiceId(presetServiceId);
    setStep(1);
  }

  if (!serviceId && selectedService) {
    setSelectedService(null);
  }

  const selectedStaff = useMemo(
    () => staffList.find((item) => item.id === staffId) || null,
    [staffList, staffId]
  );
  const selectedSlot = useMemo(
    () => slots.find((item) => item.startTime === startTime) || null,
    [slots, startTime]
  );

  useEffect(() => {
    draftRef.current = {
      serviceId,
      staffId,
      bookingDate,
      startTime,
      note,
      customerCouponId: appliedCoupon?.customerCouponId,
    };
  }, [serviceId, staffId, bookingDate, startTime, note, appliedCoupon]);

  useEffect(() => {
    let cancelled = false;
    fetchServices({ status: "ACTIVE", limit: 50, sortBy: "name", order: "asc" })
      .then((result) => {
        if (!cancelled) setServices(result.data);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được dịch vụ"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!serviceId) return;
    let cancelled = false;
    fetchService(serviceId)
      .then((service) => {
        if (!cancelled) setSelectedService(service);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được dịch vụ"));
      });
    return () => {
      cancelled = true;
    };
  }, [serviceId]);

  useEffect(() => {
    if (step < 1 || !serviceId) return;
    let cancelled = false;
    async function loadStaffList() {
      try {
        const data = await fetchAvailableStaff(serviceId);
        if (cancelled) return;
        setStaffList(data);
        const preferredId =
          presetStaffId && data.some((item) => item.id === presetStaffId) ? presetStaffId : staffId;
        if (preferredId && data.some((item) => item.id === preferredId)) {
          setStaffId(preferredId);
        } else if (staffId && !data.some((item) => item.id === staffId)) {
          setStaffId("");
          setStartTime("");
          setSlots([]);
        }
        setError("");
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được nhân viên"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadStaffList();
    return () => {
      cancelled = true;
    };
    // staffId is read to keep the current choice when the list reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, serviceId]);

  useEffect(() => {
    if (step < 3 || !serviceId || !staffId || !bookingDate) return;
    let cancelled = false;
    async function loadSlotList() {
      try {
        const data = await fetchAvailableSlots(serviceId, staffId, bookingDate);
        if (cancelled) return;
        setSlots(data);
        if (!data.some((item) => item.startTime === startTime)) {
          setStartTime("");
        }
        setError("");
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, "Không tải được khung giờ"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadSlotList();
    return () => {
      cancelled = true;
    };
    // startTime is read only to drop a slot that is no longer available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, serviceId, staffId, bookingDate]);

  useEffect(() => {
    if (step !== 4 || !serviceId || user?.role !== "CUSTOMER") return;
    let cancelled = false;
    void fetchAvailableBookingCoupons(serviceId)
      .then((coupons) => {
        if (!cancelled) setAvailableCoupons(coupons);
      })
      .catch(() => {
        if (!cancelled) setAvailableCoupons([]);
      })
      .finally(() => {
        if (!cancelled) setCouponLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [step, serviceId, user?.role]);

  function canGoNext() {
    if (step === 0) return Boolean(serviceId);
    if (step === 1) {
      if (!staffId) return false;
      if (loading && presetStaffId && staffId === presetStaffId) return true;
      return staffList.some((item) => item.id === staffId);
    }
    if (step === 2) return Boolean(bookingDate);
    if (step === 3) return Boolean(startTime);
    return true;
  }

  async function submitBooking() {
    const draft = draftRef.current;
    if (!draft.serviceId || !draft.staffId || !draft.bookingDate || !draft.startTime) return;
    if (submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setError("");
    try {
      await createBooking({
        serviceId: draft.serviceId,
        staffId: draft.staffId,
        bookingDate: draft.bookingDate,
        startTime: draft.startTime,
        note: draft.note,
        customerCouponId: draft.customerCouponId,
      });
      clearPendingBooking();
      navigate("/customer/bookings?booked=1", { replace: true });
    } catch (err) {
      submitLock.current = false;
      setError(getErrorMessage(err, "Không tạo được lịch hẹn"));
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    if (!resumeRequested || user?.role !== "CUSTOMER") return;
    if (loading || submitting) return;
    if (step !== 4 || !serviceId || !staffId || !bookingDate || !startTime) return;
    if (!slots.some((item) => item.startTime === startTime)) return;
    let cancelled = false;
    void (async () => {
      await Promise.resolve();
      if (cancelled) return;
      if (!beginResumeSubmit()) return;
      await submitBooking();
    })();
    return () => {
      cancelled = true;
    };
    // Resume runs once after login restores the saved appointment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeRequested, user?.role, loading, submitting, step, serviceId, staffId, bookingDate, startTime, slots]);

  async function handleConfirm() {
    if (!serviceId || !staffId || !bookingDate || !startTime) return;
    if (user && user.role !== "CUSTOMER") {
      setError("Chỉ tài khoản khách hàng mới có thể xác nhận đặt lịch.");
      return;
    }
    if (!user) {
      savePendingBooking({ serviceId, staffId, bookingDate, startTime, note });
      setAuthOpen(true);
      return;
    }
    await submitBooking();
  }

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">Đặt lịch</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Tạo lịch hẹn mới</h2>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {STEPS.map((label, index) => (
          <span
            key={label}
            className={`rounded-full px-3 py-1 text-xs ${
              index === step
                ? "bg-spa-primary text-white"
                : index < step
                  ? "bg-spa-primary/15 text-spa-dark"
                  : "bg-black/5 text-spa-muted"
            }`}
          >
            {index + 1}. {label}
          </span>
        ))}
      </div>

      {error ? <p className="mb-4 text-sm text-rose-700">{error}</p> : null}
      {loading ? <p className="mb-4 text-sm text-spa-muted">Đang tải...</p> : null}

      <div className="rounded-2xl bg-spa-white p-6 shadow-sm">
        {step === 0 ? (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-spa-dark">Chọn dịch vụ</h3>
            {services.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => {
                  setServiceId(service.id);
                  setLoading(true);
                }}
                className={`flex w-full items-start justify-between rounded-2xl border px-4 py-3 text-left ${
                  serviceId === service.id
                    ? "border-spa-primary bg-spa-primary/5"
                    : "border-black/5"
                }`}
              >
                <span>
                  <span className="block font-medium text-spa-dark">{service.name}</span>
                  <span className="text-sm text-spa-muted">
                    {formatDuration(service.duration)} · {formatPrice(service.price)}
                  </span>
                </span>
              </button>
            ))}
            {services.length === 0 && !loading ? (
              <p className="text-sm text-spa-muted">Chưa có dịch vụ khả dụng.</p>
            ) : null}
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-spa-dark">Chọn nhân viên</h3>
            {presetStaffId &&
            staffId === presetStaffId &&
            staffList.some((item) => item.id === presetStaffId) ? (
              <p className="rounded-xl border border-spa-primary/25 bg-spa-primary/5 px-3 py-2 text-sm text-spa-dark">
                Đã chọn sẵn nhân viên từ lịch trước. Bấm <span className="font-medium">Tiếp tục</span>{" "}
                để giữ nguyên hoặc chọn nhân viên khác bên dưới.
              </p>
            ) : null}
            {staffList.map((member) => (
              <button
                key={member.id}
                type="button"
                onClick={() => {
                  setStaffId(member.id);
                  setLoading(true);
                }}
                className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left ${
                  staffId === member.id
                    ? "border-spa-primary bg-spa-primary/5"
                    : "border-black/5"
                }`}
              >
                <Avatar name={member.name || "NV"} src={member.avatar} />
                <span>
                  <span className="block font-medium text-spa-dark">{member.name}</span>
                  <span className="text-sm text-spa-muted">
                    {member.specialization || "Chuyên viên spa"}
                  </span>
                </span>
              </button>
            ))}
            {staffList.length === 0 && !loading ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Hiện chưa có nhân viên phụ trách dịch vụ này. Vui lòng chọn dịch vụ khác hoặc liên hệ
                spa để được hỗ trợ.
              </p>
            ) : null}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-spa-dark">Chọn ngày</h3>
            <label className="block text-sm">
              Ngày hẹn
              <input
                type="date"
                min={todayLocal()}
                className="mt-1 w-full rounded-xl border px-3 py-2"
                value={bookingDate}
                onChange={(event) => {
                  setBookingDate(event.target.value);
                  setStartTime("");
                  setLoading(true);
                }}
              />
            </label>
            <p className="text-sm text-spa-muted">
              Khung giờ trống phụ thuộc lịch làm việc của nhân viên trong ngày này. Nếu chưa thấy
              giờ, hãy chọn ngày đã được xếp lịch.
            </p>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-spa-dark">Chọn giờ</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {slots.map((slot) => (
                <button
                  key={slot.startTime}
                  type="button"
                  onClick={() => setStartTime(slot.startTime)}
                  className={`rounded-2xl border px-4 py-3 text-sm ${
                    startTime === slot.startTime
                      ? "border-spa-primary bg-spa-primary text-white"
                      : "border-black/5 text-spa-dark"
                  }`}
                >
                  {slot.label}
                </button>
              ))}
            </div>
            {slots.length === 0 && !loading ? (
              <p className="text-sm text-spa-muted">
                Không còn khung giờ trống. Hãy chọn ngày khác hoặc nhân viên khác.
              </p>
            ) : null}
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-spa-dark">Xác nhận lịch hẹn</h3>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-spa-muted">Dịch vụ</dt>
                <dd className="font-medium text-spa-dark">{selectedService?.name}</dd>
              </div>
              <div>
                <dt className="text-spa-muted">Nhân viên</dt>
                <dd className="font-medium text-spa-dark">{selectedStaff?.name}</dd>
              </div>
              <div>
                <dt className="text-spa-muted">Ngày</dt>
                <dd className="font-medium text-spa-dark">{bookingDate}</dd>
              </div>
              <div>
                <dt className="text-spa-muted">Giờ</dt>
                <dd className="font-medium text-spa-dark">
                  {selectedSlot
                    ? `${formatTime(selectedSlot.startTime)} - ${formatTime(selectedSlot.endTime)}`
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-spa-muted">Thời lượng</dt>
                <dd className="font-medium text-spa-dark">
                  {selectedService ? formatDuration(selectedService.duration) : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-spa-muted">Giá</dt>
                <dd className="font-medium text-spa-primary">
                  {appliedCoupon
                    ? formatPrice(appliedCoupon.totalAmount)
                    : selectedService
                      ? formatPrice(selectedService.price)
                      : "—"}
                </dd>
              </div>
            </dl>

            {user?.role === "CUSTOMER" ? (
            <div className="rounded-2xl border border-spa-primary/20 bg-spa-bg/60 p-4">
              <h4 className="text-sm font-semibold text-spa-dark">Ưu đãi dành riêng cho bạn</h4>
              {couponLoading ? (
                <p className="mt-2 text-sm text-spa-muted">Đang tải mã khả dụng...</p>
              ) : availableCoupons.length === 0 ? (
                <p className="mt-2 text-sm text-spa-muted">Không có mã áp dụng cho dịch vụ này.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {availableCoupons.map((coupon) => (
                    <li
                      key={coupon.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-3 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-spa-dark">{coupon.programName}</p>
                        <p className="text-xs text-spa-muted">
                          {coupon.discountLabel} · {coupon.code}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={appliedCoupon?.customerCouponId === coupon.id}
                        className="rounded-full bg-spa-primary px-4 py-2 text-xs text-white disabled:opacity-50"
                        onClick={() => {
                          void applyBookingCoupon(coupon.id, serviceId)
                            .then(setAppliedCoupon)
                            .catch((err) =>
                              setError(getErrorMessage(err, "Không áp dụng được mã"))
                            );
                        }}
                      >
                        {appliedCoupon?.customerCouponId === coupon.id ? "Đang dùng" : "Sử dụng"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {appliedCoupon ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-3 text-sm">
                  <p className="font-medium text-spa-dark">
                    Đang dùng: {appliedCoupon.programName} ({appliedCoupon.couponCode})
                  </p>
                  <p className="mt-1 text-spa-muted">
                    Tạm tính: {formatPrice(appliedCoupon.originalAmount)} −{" "}
                    {formatPrice(appliedCoupon.discountAmount)} ={" "}
                    <span className="font-semibold text-spa-primary">
                      {formatPrice(appliedCoupon.totalAmount)}
                    </span>
                  </p>
                  <button
                    type="button"
                    className="mt-2 text-xs text-rose-700 hover:underline"
                    onClick={() => setAppliedCoupon(null)}
                  >
                    Bỏ áp dụng mã
                  </button>
                </div>
              ) : null}
            </div>
            ) : (
              <p className="rounded-2xl border border-spa-primary/15 bg-spa-bg/60 px-4 py-3 text-sm text-spa-muted">
                Hãy đăng nhập vào hệ thống để nhận thêm nhiều ưu đãi hơn.
              </p>
            )}

            <label className="block text-sm">
              Ghi chú (tuỳ chọn)
              <textarea
                className="mt-1 w-full rounded-xl border px-3 py-2"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Yêu cầu đặc biệt, dị ứng sản phẩm..."
              />
            </label>
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-between gap-3">
          <div className="flex gap-3">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setStep((value) => {
                    const next = value - 1;
                    if (next !== 4) {
                      setAvailableCoupons([]);
                      setAppliedCoupon(null);
                    }
                    return next;
                  });
                }}
                className="rounded-full border px-5 py-2.5"
              >
                Quay lại
              </button>
            ) : (
              <Link
                to={paths.services}
                onClick={() => clearPendingBooking()}
                className="rounded-full border px-5 py-2.5"
              >
                Hủy
              </Link>
            )}
          </div>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              disabled={!canGoNext()}
              onClick={() => {
                setStep((value) => {
                  const next = value + 1;
                  if (next >= 1) setLoading(true);
                  if (next === 4) {
                    setAppliedCoupon(null);
                    setCouponLoading(user?.role === "CUSTOMER");
                  }
                  return next;
                });
              }}
              className="rounded-full bg-spa-primary px-5 py-2.5 text-white disabled:opacity-50"
            >
              Tiếp tục
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || !canGoNext()}
              onClick={() => void handleConfirm()}
              className="rounded-full bg-spa-primary px-5 py-2.5 text-white disabled:opacity-50"
            >
              {submitting ? "Đang đặt lịch..." : "Xác nhận đặt lịch"}
            </button>
          )}
        </div>
      </div>

      <BookingAuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => {
          setAuthOpen(false);
          void submitBooking();
        }}
      />
    </section>
  );
}
