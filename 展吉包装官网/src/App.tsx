import { Routes, Route } from 'react-router';
import Layout from './components/Layout';
import LpLayout from './components/LpLayout';
import Home from './pages/Home';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CasesPage from './pages/CasesPage';
import CaseDetailPage from './pages/CaseDetailPage';
import PremiumGiftBoxPage from './pages/lp/PremiumGiftBoxPage';
import PrivacyPage from './pages/PrivacyPage';
import NotFoundPage from './pages/NotFoundPage';
import BaiduTracking from './components/BaiduTracking';

export default function App() {
  return (
    <>
      <BaiduTracking />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:slug" element={<ProductDetailPage />} />
          <Route path="/cases" element={<CasesPage />} />
          <Route path="/cases/:id" element={<CaseDetailPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route element={<LpLayout />}>
          <Route path="/lp/premium-gift-box" element={<PremiumGiftBoxPage />} />
        </Route>
      </Routes>
    </>
  );
}
