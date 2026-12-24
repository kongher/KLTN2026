import { createContext } from "react";
import type { HomeReview, HomeSettings, HomeVoucher } from "../types/home";

export type HomeContentContextValue = {
  settings: HomeSettings;
  reviews: HomeReview[];
  vouchers: HomeVoucher[];
  loading: boolean;
  refresh: () => Promise<void>;
};

export const HomeContentContext = createContext<HomeContentContextValue | undefined>(undefined);
