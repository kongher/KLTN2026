type RegisterSuccessPopupProps = {
  open: boolean;
};

export default function RegisterSuccessPopup({ open }: RegisterSuccessPopupProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="register-success-title"
        className="w-full max-w-sm rounded-2xl bg-white px-6 py-7 text-center shadow-lg"
      >
        <p id="register-success-title" className="text-base font-medium text-stone-900">
          Bạn đã đăng ký tài khoản thành công.
        </p>
      </div>
    </div>
  );
}
