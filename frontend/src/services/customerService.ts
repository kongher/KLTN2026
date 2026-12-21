import api from "./api";
import type { ApiSuccess } from "../types/auth";
import type {
  CustomerCreatePayload,
  CustomerPayload,
  CustomerProfile,
  CustomerQuery,
} from "../types/customer";
import type { EmailChangeRequest } from "../types/staff";
import type { Pagination } from "../types/service";

type PaginatedCustomers = ApiSuccess<CustomerProfile[]> & { pagination: Pagination };

function toParams(query: CustomerQuery = {}) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      params.set(key, String(value));
    }
  });
  return params;
}

export async function fetchCustomerList(query: CustomerQuery = {}) {
  const { data } = await api.get<PaginatedCustomers>("/customers", {
    params: toParams(query),
  });
  return data;
}

export async function fetchCustomer(id: string) {
  const { data } = await api.get<ApiSuccess<CustomerProfile>>(`/customers/${id}`);
  return data.data;
}

export async function createCustomer(payload: CustomerCreatePayload) {
  const { data } = await api.post<ApiSuccess<CustomerProfile>>("/customers", payload);
  return data.data;
}

export async function updateCustomer(id: string, payload: CustomerPayload) {
  const { data } = await api.put<ApiSuccess<CustomerProfile>>(`/customers/${id}`, payload);
  return data.data;
}

export async function requestCustomerEmailChange(id: string, newEmail: string) {
  const { data } = await api.post<ApiSuccess<EmailChangeRequest>>(`/customers/${id}/email-change`, {
    newEmail,
  });
  return data.data;
}

export async function changeCustomerLock(id: string, locked: boolean) {
  const { data } = await api.patch<ApiSuccess<CustomerProfile>>(`/customers/${id}/status`, {
    locked,
  });
  return data.data;
}

export async function deleteCustomer(id: string) {
  const { data } = await api.delete<ApiSuccess<null>>(`/customers/${id}`);
  return data;
}