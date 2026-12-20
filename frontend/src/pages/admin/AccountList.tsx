import { useEffect, useState } from "react";
import Avatar from "../../components/Avatar";
import ConfirmDialog from "../../components/ConfirmDialog";
import { useAuth } from "../../contexts/AuthContext";
import { changeCustomerLock, deleteCustomer } from "../../services/customerService";
import { changeStaffStatus, deleteStaff, fetchManagedAccounts } from "../../services/staffService";
import type { Pagination } from "../../types/service";
import type {
  AccountStatus,
  ManagedAccount,
  ManagedAccountSummary,
  ManagedAccountType,
} from "../../types/staff";
import { ACCOUNT_STATUS_LABEL } from "../../utils/statusLabels";
import { getErrorMessage } from "../../utils/getErrorMessage";

type PendingAction =
  | { type: "lock"; account: ManagedAccount }
  | { type: "unlock"; account: ManagedAccount }
  | { type: "delete"; account: ManagedAccount };

const ACTION_COPY: Record<
  PendingAction["type"],
  { title: string; confirmLabel: string; tone: "danger" | "warning" | "default" }
> = {
  lock: {
    title: "Khóa tài khoản?",
    confirmLabel: "Khóa tài khoản",
    tone: "warning",
  },
  unlock: {
    title: "Mở khóa tài khoản?",
    confirmLabel: "Mở khóa",
    tone: "default",
  },
  delete: {
    title: "Bạn có chắc muốn xóa nhân viên này không?",
    confirmLabel: "Xác nhận",
    tone: "danger",
  },
};

const EMPTY_SUMMARY: ManagedAccountSummary = { total: 0, staff: 0, customers: 0 };

function actionDescription(action: PendingAction) {
  const name = action.account.name;
  if (action.type === "lock") {
    return `${name} sẽ không thể đăng nhập hoặc tiếp tục dùng phiên hiện tại cho đến khi được mở khóa. Lịch hẹn đang có không tự hủy.`;
  }
  if (action.type === "unlock") {
    return `Cho phép ${name} đăng nhập trở lại.`;
  }
  return "";
}

function statusClass(status: AccountStatus) {
  if (status === "ACTIVE") return "bg-green-100 text-green-700";
  if (status === "LOCKED") return "bg-rose-50 text-rose-700";
  if (status === "BANNED") return "bg-rose-100 text-rose-800";
  return "bg-black/5 text-spa-muted";
}

function typeClass(type: ManagedAccountType) {
  if (type === "STAFF") return "bg-[#C9A46C]/15 text-[#8a6b3c]";
  return "bg-spa-primary/10 text-spa-dark";
}

export default function AccountList() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<ManagedAccount[]>([]);
  const [summary, setSummary] = useState<ManagedAccountSummary>(EMPTY_SUMMARY);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [search, setSearch] = useState("");
  const [accountType, setAccountType] = useState<"ALL" | ManagedAccountType>("ALL");
  const [accountStatus, setAccountStatus] = useState<"ALL" | "ACTIVE" | "LOCKED">("ALL");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [toast, setToast] = useState("");
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [working, setWorking] = useState(false);
  const [deletedName, setDeletedName] = useState("");

  async function load() {
    setLoading(true);
    try {
      const result = await fetchManagedAccounts({
        search,
        accountType,
        accountStatus,
        page,
        limit: 10,
      });
      setAccounts(result.data);
      setSummary(result.summary);
      setPagination(result.pagination);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Không tải được danh sách tài khoản"));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, accountType, accountStatus, page]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 1000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!deletedName) return;
    const timer = window.setTimeout(() => setDeletedName(""), 2000);
    return () => window.clearTimeout(timer);
  }, [deletedName]);

  function isSelf(account: ManagedAccount) {
    return user?.id === account.userId;
  }

  async function runPending() {
    if (!pending?.account.id) return;
    setWorking(true);
    setError("");
    setMessage("");
    try {
      const { account, type } = pending;
      const customer = account.accountType === "CUSTOMER";
      if (type === "delete") {
        if (customer) {
          await deleteCustomer(account.id!);
        } else {
          await deleteStaff(account.id!);
        }
        setDeletedName(account.name);
      } else if (customer) {
        await changeCustomerLock(account.id!, type === "lock");
        if (type === "lock") {
          setMessage(`Đã khóa tài khoản của ${account.name}`);
        } else {
          setMessage("");
          setToast(`Đã mở khóa tài khoản của ${account.name}`);
        }
      } else {
        await changeStaffStatus(account.id!, { locked: type === "lock" });
        if (type === "lock") {
          setMessage(`Đã khóa tài khoản của ${account.name}`);
        } else {
          setMessage("");
          setToast(`Đã mở khóa tài khoản của ${account.name}`);
        }
      }
      setPending(null);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
      setPending(null);
    } finally {
      setWorking(false);
    }
  }

  const cards = [
    { label: "Tổng tài khoản", value: summary.total },
    { label: "Nhân viên", value: summary.staff },
    { label: "Khách hàng", value: summary.customers },
  ];

  return (
    <section>
      <div className="mb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-[#C9A46C]">Tài khoản & Bảo mật</p>
        <h2 className="mt-1 text-2xl font-semibold text-spa-dark">Quản trị tài khoản</h2>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {cards.map((card) => (
          <article key={card.label} className="rounded-2xl bg-spa-white px-5 py-4 shadow-sm">
            <p className="text-xs uppercase tracking-[0.18em] text-[#C9A46C]">{card.label}</p>
            <p className="mt-2 text-3xl font-semibold text-spa-dark">{loading ? "—" : card.value}</p>
          </article>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Tìm theo tên, email, SĐT"
          className="min-w-0 flex-1 rounded-xl border border-black/10 bg-spa-white px-3 py-2.5"
        />
        <select
          aria-label="Loại tài khoản"
          value={accountType}
          onChange={(event) => {
            setAccountType(event.target.value as "ALL" | ManagedAccountType);
            setPage(1);
          }}
          className="rounded-xl border border-black/10 bg-spa-white px-3 py-2.5 md:w-52"
        >
          <option value="ALL">Tất cả tài khoản</option>
          <option value="STAFF">Nhân viên</option>
          <option value="CUSTOMER">Khách hàng</option>
        </select>
        <select
          aria-label="Trạng thái tài khoản"
          value={accountStatus}
          onChange={(event) => {
            setAccountStatus(event.target.value as "ALL" | "ACTIVE" | "LOCKED");
            setPage(1);
          }}
          className="rounded-xl border border-black/10 bg-spa-white px-3 py-2.5 md:w-52"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="ACTIVE">Hoạt động</option>
          <option value="LOCKED">Đã khóa</option>
        </select>
      </div>

      {toast ? (
        <div
          role="status"
          className="fixed left-1/2 top-6 z-[70] -translate-x-1/2 rounded-2xl bg-spa-dark px-5 py-3 text-sm text-white shadow-lg"
        >
          {toast}
        </div>
      ) : null}

      {error ? <p className="mb-3 text-sm text-rose-700">{error}</p> : null}
      {message ? <p className="mb-3 text-sm text-spa-primary">{message}</p> : null}
      {loading ? <p className="mb-3 text-sm text-spa-muted">Đang tải danh sách tài khoản...</p> : null}

      <div className="overflow-hidden rounded-2xl bg-spa-white shadow-sm">
        <div className="hidden md:block">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-black/5 text-spa-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Tài khoản</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Loại</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="px-4 py-3 font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.userId} className="border-t border-black/5">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={account.name} src={account.avatar} />
                      <div>
                        <p className="font-medium text-spa-dark">{account.name}</p>
                        <p className="text-xs text-spa-muted">{account.phone}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-spa-dark">{account.email}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-3 py-1 text-xs ${typeClass(account.accountType)}`}>
                      {account.accountType === "STAFF" ? "Nhân viên" : "Khách hàng"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-3 py-1 text-xs ${statusClass(account.accountStatus)}`}>
                      {ACCOUNT_STATUS_LABEL[account.accountStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <AccountActions
                      account={account}
                      self={isSelf(account)}
                      onPending={setPending}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-black/5 md:hidden">
          {accounts.map((account) => (
            <article key={account.userId} className="space-y-3 px-4 py-4">
              <div className="flex items-center gap-3">
                <Avatar name={account.name} src={account.avatar} />
                <div className="min-w-0">
                  <p className="font-medium text-spa-dark">{account.name}</p>
                  <p className="truncate text-sm text-spa-muted">{account.email}</p>
                  <p className="text-xs text-spa-muted">{account.phone}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className={`rounded-full px-3 py-1 text-xs ${typeClass(account.accountType)}`}>
                  {account.accountType === "STAFF" ? "Nhân viên" : "Khách hàng"}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs ${statusClass(account.accountStatus)}`}>
                  {ACCOUNT_STATUS_LABEL[account.accountStatus]}
                </span>
              </div>
              <AccountActions account={account} self={isSelf(account)} onPending={setPending} />
            </article>
          ))}
        </div>

        {!loading && accounts.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-spa-muted">Không có tài khoản phù hợp.</p>
        ) : null}
      </div>

      {pagination && pagination.totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((value) => value - 1)}
            className="rounded-full border px-4 py-2 disabled:opacity-40"
          >
            Trước
          </button>
          <span className="text-spa-muted">
            {pagination.page}/{pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((value) => value + 1)}
            className="rounded-full border px-4 py-2 disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(pending)}
        title={
          pending?.type === "delete"
            ? pending.account.accountType === "CUSTOMER"
              ? "Bạn có chắc muốn xóa khách hàng này không?"
              : ACTION_COPY.delete.title
            : pending
              ? ACTION_COPY[pending.type].title
              : ""
        }
        description={pending ? actionDescription(pending) : ""}
        confirmLabel={pending ? ACTION_COPY[pending.type].confirmLabel : "Xác nhận"}
        cancelLabel="Đóng"
        tone={pending ? ACTION_COPY[pending.type].tone : "default"}
        loading={working}
        onConfirm={() => void runPending()}
        onCancel={() => setPending(null)}
      />
      {deletedName ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-delete-success-title"
            className="w-full max-w-sm rounded-2xl bg-white px-6 py-7 text-center shadow-lg"
          >
            <p id="account-delete-success-title" className="text-base font-medium text-stone-900">
              Bạn đã xóa {deletedName} thành công.
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function AccountActions({
  account,
  self,
  onPending,
}: {
  account: ManagedAccount;
  self: boolean;
  onPending: (action: PendingAction) => void;
}) {
  if (!account.id) {
    return <span className="text-xs text-spa-muted">—</span>;
  }

  if (self) {
    return <span className="text-xs text-spa-muted">Tài khoản hiện tại</span>;
  }

  const locked = account.accountStatus === "LOCKED";

  return (
    <div className="flex flex-wrap gap-3 text-sm">
      <button
        type="button"
        onClick={() => onPending({ type: locked ? "unlock" : "lock", account })}
      >
        {locked ? "Mở khóa" : "Khóa"}
      </button>
      <button
        type="button"
        className="text-rose-700"
        onClick={() => onPending({ type: "delete", account })}
      >
        Xóa
      </button>
    </div>
  );
}
