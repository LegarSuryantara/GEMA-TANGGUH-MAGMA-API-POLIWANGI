import { useEffect, useState } from "react";

// Path hash saat ini, mis. "#/relawan" → "/relawan". Default "/".
export const currentPath = () => window.location.hash.replace(/^#/, "") || "/";

// Berlangganan perubahan hash dan mengembalikan path aktif.
export function useHashRoute() {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const onChange = () => setPath(currentPath());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return path;
}

// Navigasi hash tanpa reload halaman.
export function navigate(path) {
  window.location.hash = path;
}
