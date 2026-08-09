import { Component, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { StoreProvider, useStore } from '@/store/AppContext';

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, fontFamily: 'monospace', whiteSpace: 'pre-wrap', color: '#b91c1c' }}>
          <h1 style={{ fontSize: 18, fontWeight: 700 }}>页面渲染出错</h1>
          {String(this.state.error)}
          {'\n'}{this.state.error.stack}
        </div>
      );
    }
    return this.props.children;
  }
}
import { Toaster } from 'sonner';
import Layout from '@/components/Layout';
import Login from '@/pages/Login';
import TodoPage from '@/pages/TodoPage';
import BoardPage from '@/pages/BoardPage';
import OrdersPage from '@/pages/OrdersPage';
import NewOrderPage from '@/pages/NewOrderPage';
import OrderDetailPage from '@/pages/OrderDetailPage';
import PurchasePage from '@/pages/PurchasePage';
import CostPage from '@/pages/CostPage';
import RolesPage from '@/pages/RolesPage';
import VendorsPage from '@/pages/VendorsPage';
import CustomersPage from '@/pages/CustomersPage';

function Guarded() {
  const { user } = useStore();
  if (!user) return <Navigate to="/login" replace />;
  return <Layout />;
}

export default function App() {
  return (
    <StoreProvider>
      <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Guarded />}>
          <Route path="/" element={<TodoPage />} />
          <Route path="/board" element={<BoardPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/orders/new" element={<NewOrderPage />} />
          <Route path="/orders/:id" element={<OrderDetailPage />} />
          <Route path="/purchase" element={<PurchasePage />} />
          <Route path="/cost" element={<CostPage />} />
          <Route path="/vendors" element={<VendorsPage />} />
          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/roles" element={<RolesPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster richColors position="top-center" />
      </ErrorBoundary>
    </StoreProvider>
  );
}
