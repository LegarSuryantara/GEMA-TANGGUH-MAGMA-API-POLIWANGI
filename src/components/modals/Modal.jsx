import BaseModal from "../layout/Modal.jsx";

// Adaptor Modal: mendukung `open` dan `panelClass` seperti snippet,
// sementara implementasi asli tetap di components/layout/Modal.jsx.
export default function Modal({
  open = true,
  onClose,
  title,
  panelClass,
  width,
  children,
}) {
  if (!open) return null;

  return (
    <BaseModal
      title={title}
      width={panelClass ?? width ?? "max-w-[490px]"}
      onClose={onClose}
    >
      {children}
    </BaseModal>
  );
}
