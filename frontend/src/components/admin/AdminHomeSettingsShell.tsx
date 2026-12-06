import type { FormEvent, ReactNode } from "react";

type AdminHomeSettingsShellProps = {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  saving: boolean;
  message: string;
  error: string;
  onSubmit: (event: FormEvent) => void;
  footerExtra?: ReactNode;
};

export const homeSettingsInputClass =
  "mt-1 w-full rounded-xl border border-black/10 bg-spa-white px-3 py-2";

export function AdminSettingsField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="text-spa-muted">{label}</span>
      {children}
    </label>
  );
}

export default function AdminHomeSettingsShell({
  eyebrow,
  title,
  description,
  children,
  saving,
  message,
  error,
  onSubmit,
  footerExtra,
}: AdminHomeSettingsShellProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="rounded-2xl bg-spa-white p-6 shadow-sm">
        <p className="text-xs uppercase tracking-[0.25em] text-spa-accent">{eyebrow}</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">{title}</h2>
        <p className="mt-2 max-w-2xl text-sm text-spa-muted">{description}</p>
      </div>

      {message ? <p className="text-sm text-spa-primary">{message}</p> : null}
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      {children}

      <div className="flex flex-wrap justify-end gap-2">
        {footerExtra}
        <button
          type="submit"
          disabled={saving}
          className="rounded-full bg-spa-primary px-5 py-2.5 text-white hover:bg-spa-dark disabled:opacity-60"
        >
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </form>
  );
}