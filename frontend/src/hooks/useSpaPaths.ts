import { useAuth } from "../contexts/AuthContext";

export function useSpaPaths() {
  const { user } = useAuth();
  const isCustomer = user?.role === "CUSTOMER";
  const services = isCustomer ? "/customer/services" : "/services";
  const bookingsNew = isCustomer ? "/customer/bookings/new" : "/bookings/new";

  return {
    isCustomer,
    home: isCustomer ? "/customer/dashboard" : "/home",
    services,
    bookingsNew,
    promotions: isCustomer ? "/customer/coupons" : "/promotions",
    service: (id: string) => `${services}/${id}`,
    booking: (serviceId?: string, staffId?: string) => {
      const params = new URLSearchParams();
      if (serviceId) params.set("serviceId", serviceId);
      if (staffId) params.set("staffId", staffId);
      const query = params.toString();
      return query ? `${bookingsNew}?${query}` : bookingsNew;
    },
  };
}
