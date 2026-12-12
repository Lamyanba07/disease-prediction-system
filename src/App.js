
import { BrowserRouter, Routes, Route } from "react-router-dom";
import HomePage from "./pages/HomePage";
import SymptomIntakePage from "./pages/SymptomIntakePage";
import InteractiveIntakePage from "./pages/InteractiveIntakePage";
import PharmacyFinder from "./components/PharmacyFinder";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/symptom-intake" element={<SymptomIntakePage />} />
        <Route path="/interactive" element={<InteractiveIntakePage />} />
        <Route path="/pharmacy-finder" element={<PharmacyFinder />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
