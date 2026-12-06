import api from "./api";
import type { ApiSuccess } from "../types/auth";
import type { Pagination } from "../types/service";
import type {
  ManagedAccount,
  ManagedAccountQuery,
  ManagedAccountSummary,
  StaffMember,
  EmailChangeRequest,
  StaffPayload,
  StaffQuery,
  StaffServiceItem,
  StaffStatus,
} from "../types/staff";

type PaginatedStaff = ApiSuccess<StaffMember[]> & { pagination: Pagination };
type ManagedAccountResponse = ApiSuccess<ManagedAccount[]> & {
  pagination: Pagination;
  summary: ManagedAccountSummary;
};

function toParams(query: Record<string, string | number | undefined> = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  });
  return params;
}

export async function fetchManagedAccounts(query: ManagedAccountQuery = {}) {
  const { data } = await api.get<ManagedAccountResponse>("/admin/accounts", {
    params: toParams(query),
  });
  return data;
}

export async function fetchStaffList(query: StaffQuery = {}) {
  const { data } = await api.get<PaginatedStaff>("/staff", {
    params: toParams(query),
  });
  return data;
}

export async function fetchStaff(id: string) {
  const { data } = await api.get<ApiSuccess<StaffMember>>(`/staff/${id}`);
  return data.data;
}

export async function createStaff(payload: StaffPayload) {
  const { data } = await api.post<ApiSuccess<StaffMember>>("/staff", payload);
  return data.data;
}

export async function updateStaff(id: string, payload: Partial<StaffPayload>) {
  const { data } = await api.put<ApiSuccess<StaffMember>>(`/staff/${id}`, payload);
  return data.data;
}

export async function changeStaffStatus(
  id: string,
  payload: { status?: StaffStatus; locked?: boolean }
) {
  const { data } = await api.patch<ApiSuccess<StaffMember>>(`/staff/${id}/status`, payload);
  return data.data;
}

export async function deleteStaff(id: string) {
  const { data } = await api.delete<ApiSuccess<null>>(`/staff/${id}`);
  return data;
}

export async function fetchStaffServices(id: string) {
  const { data } = await api.get<ApiSuccess<StaffServiceItem[]>>(`/staff/${id}/services`);
  return data.data;
}

export async function assignStaffServices(id: string, serviceIds: string[]) {
  const { data } = await api.put<ApiSuccess<StaffServiceItem[]>>(`/staff/${id}/services`, {
    serviceIds,
  });
  return data.data;
}

export async function fetchStaffProfile() {
  const { data } = await api.get<ApiSuccess<StaffMember>>("/staff/profile");
  return data.data;
}

export async function updateStaffProfile(payload: Partial<StaffPayload>) {
  const { data } = await api.put<ApiSuccess<StaffMember>>("/staff/profile", payload);
  return data.data;
}

export async function fetchMyEmailChange() {
  const { data } = await api.get<ApiSuccess<EmailChangeRequest | null>>("/staff/profile/email-change");
  return data.data ?? null;
}

export async function requestMyEmailChange(newEmail: string) {
  const { data } = await api.post<ApiSuccess<EmailChangeRequest>>("/staff/profile/email-change", {
    newEmail,
  });
  return data.data;
}

export async function verifyMyEmailChange(otp: string) {
  const { data } = await api.post<ApiSuccess<StaffMember>>("/staff/profile/email-change/verify", {
    otp,
  });
  return data.data;
}

export async function resendMyEmailChange() {
  const { data } = await api.post<ApiSuccess<EmailChangeRequest>>("/staff/profile/email-change/resend");
  return data.data;
}

export async function requestStaffEmailChange(id: string, newEmail: string) {
  const { data } = await api.post<ApiSuccess<EmailChangeRequest>>(`/staff/${id}/email-change`, {
    newEmail,
  });
  return data.data;
}
