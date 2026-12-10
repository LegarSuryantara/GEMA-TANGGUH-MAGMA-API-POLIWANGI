export default function Footer({ active = "warga" }) {
  const centered = active === "login";

  return (
    <footer className="w-full border-t border-slate-200/80 bg-[#f1f4f7] text-xs text-slate-600 py-3 px-4 sm:px-6">
      <div
        className={`max-w-[1320px] mx-auto flex flex-col gap-1 text-center ${
          centered
            ? "items-center justify-center"
            : "sm:flex-row items-center justify-between sm:text-left"
        }`}
      >
        <span>Sumber Data: MAGMA Indonesia, PVMBG</span>
        <span>Bukan merupakan kanal peringatan resmi PVMBG.</span>
      </div>
    </footer>
  );
}
