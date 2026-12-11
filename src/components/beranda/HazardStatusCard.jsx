import StatusCard from "../home/StatusCard.jsx";

// Beranda mengirim data lewat prop `data`; StatusCard memakai `hazard`.
export default function HazardStatusCard({ data, ...rest }) {
  return <StatusCard hazard={data} {...rest} />;
}
