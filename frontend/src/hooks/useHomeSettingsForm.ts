import { useState, type FormEvent } from "react";
import { useHomeContent } from "../contexts/useHomeContent";
import { createHomeLayoutTemplate, normalizeHomeSettings } from "../utils/homeSettings";
import { updateHomeSettings } from "../services/homeService";
import type { HomeSettings } from "../types/home";
import { getErrorMessage } from "../utils/getErrorMessage";

export function cloneHomeSettings(value: HomeSettings): HomeSettings {
  return JSON.parse(JSON.stringify(normalizeHomeSettings(value))) as HomeSettings;
}

export function useHomeSettingsForm() {
  const { settings, refresh } = useHomeContent();
  const [form, setForm] = useState<HomeSettings>(() => cloneHomeSettings(settings));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [trackedSettings, setTrackedSettings] = useState(settings);

  if (settings !== trackedSettings) {
    setTrackedSettings(settings);
    setForm(cloneHomeSettings(settings));
  }

  function patch<K extends keyof HomeSettings>(key: K, value: HomeSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function saveForm() {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await updateHomeSettings(form);
      await refresh();
      setMessage("Đã lưu cài đặt trang chủ.");
    } catch (err) {
      setError(getErrorMessage(err, "Không lưu được cài đặt"));
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await saveForm();
  }

  function applyLayoutTemplate() {
    if (
      window.confirm(
        "Tạo khung bố cục trống trong form? Bạn vẫn cần bấm Lưu để áp dụng lên trang chủ."
      )
    ) {
      setForm(cloneHomeSettings(createHomeLayoutTemplate()));
    }
  }

  return {
    form,
    patch,
    saving,
    message,
    error,
    handleSubmit,
    saveForm,
    applyLayoutTemplate,
  };
}