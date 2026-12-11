import HazardTabs from "../home/HazardTabs.jsx";

// Beranda memakai prop `active`; komponen asli memakai `activeId`.
export default function BerandaHazardTabs({ active, onChange }) {
  return <HazardTabs activeId={active} onChange={onChange} />;
}
