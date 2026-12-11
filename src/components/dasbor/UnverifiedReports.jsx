import BaseUnverifiedReports from "../relawan/UnverifiedReports.jsx";
import { useApp } from "../../context/AppContext.jsx";

export default function UnverifiedReports() {
  const { reports, verifyReport } = useApp();

  return <BaseUnverifiedReports reports={reports} onVerify={verifyReport} />;
}
