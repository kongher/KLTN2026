import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { EMPTY_HOME_SETTINGS, normalizeHomeSettings } from "../utils/homeSettings";
import { fetchHomeContent } from "../services/homeService";
import type { HomeReview, HomeSettings, HomeVoucher } from "../types/home";
import { HomeContentContext } from "./homeContentStore";

export function HomeContentProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<HomeSettings>(EMPTY_HOME_SETTINGS);
  const [reviews, setReviews] = useState<HomeReview[]>([]);
  const [vouchers, setVouchers] = useState<HomeVoucher[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const content = await fetchHomeContent();
      setSettings(normalizeHomeSettings(content.settings));
      setReviews(content.reviews || []);
      setVouchers(content.vouchers || []);
    } catch {
      setSettings(EMPTY_HOME_SETTINGS);
      setReviews([]);
      setVouchers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const content = await fetchHomeContent();
        if (cancelled) return;
        setSettings(normalizeHomeSettings(content.settings));
        setReviews(content.reviews || []);
        setVouchers(content.vouchers || []);
      } catch {
        if (cancelled) return;
        setSettings(EMPTY_HOME_SETTINGS);
        setReviews([]);
        setVouchers([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({ settings, reviews, vouchers, loading, refresh }),
    [settings, reviews, vouchers, loading, refresh]
  );

  return <HomeContentContext.Provider value={value}>{children}</HomeContentContext.Provider>;
}
