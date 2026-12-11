import ShelterMap from "../relawan/ShelterMap.jsx";

// Dasbor membungkus peta dengan kartunya sendiri, jadi peta dirender tanpa frame.
export default function RelawanMap({ shelters }) {
  return <ShelterMap shelters={shelters} framed={false} />;
}
