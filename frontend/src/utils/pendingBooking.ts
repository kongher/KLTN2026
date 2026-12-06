import type { AuthUser, ProfileUser } from "../types/auth";
import { getPostLoginPath } from "../contexts/AuthContext";

const STORAGE_KEY = "lumina.pendingBooking";

export type PendingBookingDraft = {
  serviceId: string;
  staffId: string;
  bookingDate: string;
  startTime: string;
  note: string;
};

let resumeSubmitStarted = false;

export function savePendingBooking(draft: PendingBookingDraft) {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

export function readPendingBooking(): PendingBookingDraft | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<PendingBookingDraft>;
    if (
      !parsed ||
      typeof parsed.serviceId !== "string" ||
      typeof parsed.staffId !== "string" ||
      typeof parsed.bookingDate !== "string" ||
      typeof parsed.startTime !== "string"
    ) {
      return null;
    }

    return {
      serviceId: parsed.serviceId,
      staffId: parsed.staffId,
      bookingDate: parsed.bookingDate,
      startTime: parsed.startTime,
      note: typeof parsed.note === "string" ? parsed.note : "",
    };
  } catch {
    return null;
  }
}

export function clearPendingBooking() {
  sessionStorage.removeItem(STORAGE_KEY);
}

export function beginResumeSubmit() {
  if (resumeSubmitStarted) return false;
  resumeSubmitStarted = true;
  return true;
}

export function resolveAuthRedirect(user: AuthUser | ProfileUser) {
  if (user.role === "CUSTOMER" && readPendingBooking()) {
    return "/customer/bookings/new?resume=1";
  }
  return getPostLoginPath(user);
}
