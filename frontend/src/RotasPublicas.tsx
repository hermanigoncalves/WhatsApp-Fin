import { Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import GuiasIndexPage from './pages/GuiasIndexPage';
import GuiaArtigoPage from './pages/GuiaArtigoPage';
import PrivacidadePage from './pages/PrivacidadePage';
import TermosPage from './pages/TermosPage';
import NotFoundPage from './pages/NotFoundPage';

export default function RotasPublicas() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/guias" element={<GuiasIndexPage />} />
      <Route path="/guias/:slug" element={<GuiaArtigoPage />} />
      <Route path="/privacidade" element={<PrivacidadePage />} />
      <Route path="/termos" element={<TermosPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
