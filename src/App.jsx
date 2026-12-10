import { useEffect, useRef, useState } from "react";
import Header from "./components/layout/Header.jsx";
import Footer from "./components/layout/Footer.jsx";
import Toast from "./components/layout/Toast.jsx";
import { AppStateProvider } from "./state/AppContext.jsx";
import BerandaWarga from "./pages/BerandaWarga.jsx";
import DasborRelawan from "./pages/DasborRelawan.jsx";
import Login from "./pages/login.jsx";

// Router hash sederhana tanpa dependensi.
// Jika nanti memakai react-router, ganti bagian ini dengan <Routes>.
const ROUTES = {
  "/": { id: "warga", Page: BerandaWarga },
  "/relawan": { id: "relawan", Page: DasborRelawan },
  "/login": { id: "login", Page: Login },
  // Alias lama agar tautan #/masuk tetap berfungsi.
  "/masuk": { id: "login", Page: Login },
};

const AUTH_PATHS = ["/login", "/masuk"];
const isAuthPath = (path) => AUTH_PATHS.includes(path);

const currentPath = () => window.location.hash.replace(/^#/, "") || "/";

export default function App() {
  const [path, setPath] = useState(currentPath);
  const lastAppPath = useRef(
    isAuthPath(currentPath()) ? "/" : currentPath()
  );

  useEffect(() => {
    const onChange = () => setPath(currentPath());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  useEffect(() => {
    if (!isAuthPath(path)) lastAppPath.current = path;
  }, [path]);

  const { id, Page } = ROUTES[path] ?? ROUTES["/"];
  const backHref = `#${lastAppPath.current || "/"}`;

  return (
    <AppStateProvider>
      <div className="min-h-screen flex flex-col bg-[#f6f8fa] text-[#1a2433]">
        <Header active={id} backHref={backHref} />
        <main className="flex-1 w-full">
          <Page />
        </main>
        <Footer active={id} />
        <Toast />
      </div>
    </AppStateProvider>
  );
}
