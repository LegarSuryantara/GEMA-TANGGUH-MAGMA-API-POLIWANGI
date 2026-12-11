import ShelterForm from "../relawan/ShelterForm.jsx";
import { useApp } from "../../context/AppContext.jsx";

export default function AssetForm() {
  const { addShelter } = useApp();

  return <ShelterForm onSave={addShelter} />;
}
