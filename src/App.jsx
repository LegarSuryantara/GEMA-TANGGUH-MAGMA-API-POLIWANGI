import { useEffect, useRef } from "react";
import { AppProvider } from "./context/AppContext.jsx";
import { useHashRoute, navigate } from "./lib/router.js";
import Header from "./components/layout/Header.jsx";
import Footer from "./components/layout/Footer.jsx";
import Toast from "./components/layout/Toast.jsx";
import BerandaWarga from "./pages/BerandaWarga.jsx";
import DasborRelawan from "./pages/DasborRelawan.jsx";
import Login from "./pages/login.jsx";

const ROUTES = {
  "/": { view: "beranda", Page: BerandaWarga },
  "/relawan": { view: "dasbor", Page: DasborRelawan },
  "/masuk": { view: "auth", Page: Login },
  // Alias lama agar tautan #/login tetap berfungsi.
  "/login": { view: "auth", Page: Login },
};

function Shell() {
  const path = useHashRoute();
  const { view, Page } = ROUTES[path] ?? ROUTES["/"];
  const previous = useRef("/");

  // Ingat halaman terakhir (selain Masuk/Daftar) untuk tombol "Kembali ke Aplikasi".
  useEffect(() => {
    if (view !== "auth") previous.current = path in ROUTES ? path : "/";
  }, [view, path]);

  const toggleAuth = () => navigate(view === "auth" ? previous.current : "/masuk");

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f8fa] text-[#1a2433]">
      <Header view={view} onToggleAuth={toggleAuth} />
      <main className="flex-1 w-full">
        <Page />
      </main>
      <Footer centered={view === "auth"} />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
