import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/useAuth';
import { homeFor } from './utils/format';

import Login from './pages/Login';
const Dashboard = lazy(() => import('./pages/Dashboard'));
const UserManagement = lazy(() => import('./pages/UserManagement'));
const RegisterBuyer = lazy(() => import('./pages/RegisterBuyer'));
const AddProduct = lazy(() => import('./pages/AddProduct'));
const UserForm = lazy(() => import('./pages/UserForm'));
const Payments = lazy(() => import('./pages/Payments'));
const PaymentQr = lazy(() => import('./pages/PaymentQr'));
const MyOrders = lazy(() => import('./pages/MyOrders'));
const AiCountFlow = lazy(() => import('./pages/AiCountFlow'));
const StockHistory = lazy(() => import('./pages/StockHistory'));
const WhatsappMessages = lazy(() => import('./pages/WhatsappMessages'));
const NewOrder = lazy(() => import('./pages/NewOrder'));
const OrderHistory = lazy(() => import('./pages/OrderHistory'));
const StockList = lazy(() => import('./pages/StockList'));
const UpdateStock = lazy(() => import('./pages/UpdateStock'));
const OrderList = lazy(() => import('./pages/OrderList'));
const UpdateOrderStatus = lazy(() => import('./pages/UpdateOrderStatus'));
const OrderTracking = lazy(() => import('./pages/OrderTracking'));
import AppLayout from './components/layout/AppLayout';
import Spinner from './components/ui/Spinner';

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <Spinner fullPage />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return (
    <AppLayout>
      <Suspense fallback={<Spinner fullPage />}>{children}</Suspense>
    </AppLayout>
  );
};

// Sends people to the right home page for their role (buyers have no dashboard)
const HomeRedirect = () => {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
};

export default function App() {
  return (
    <Suspense fallback={<Spinner fullPage />}>
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      <Route path="/track" element={<OrderTracking />} />
      <Route path="/track/:id" element={<OrderTracking />} /> {/* public share link */}

      {/* Protected */}
      <Route path="/dashboard" element={<ProtectedRoute roles={['admin', 'staff']}><Dashboard /></ProtectedRoute>} />
      <Route path="/users" element={<ProtectedRoute roles={['admin']}><UserManagement /></ProtectedRoute>} />
      <Route path="/users/register" element={<ProtectedRoute roles={['admin']}><RegisterBuyer /></ProtectedRoute>} />
      <Route path="/users/staff/new" element={<ProtectedRoute roles={['admin']}><UserForm /></ProtectedRoute>} />
      <Route path="/users/:id/edit" element={<ProtectedRoute roles={['admin']}><UserForm /></ProtectedRoute>} />
      <Route path="/stock" element={<ProtectedRoute roles={['admin', 'staff']}><StockList /></ProtectedRoute>} />
      <Route path="/stock/new" element={<ProtectedRoute roles={['admin']}><AddProduct /></ProtectedRoute>} />
      <Route path="/stock/update" element={<ProtectedRoute roles={['admin', 'staff']}><UpdateStock /></ProtectedRoute>} />
      <Route path="/stock/ai/stock-in" element={<ProtectedRoute roles={['admin', 'staff']}><AiCountFlow mode="stock_in" /></ProtectedRoute>} />
      <Route path="/stock/ai/opname" element={<ProtectedRoute roles={['admin', 'staff']}><AiCountFlow mode="opname" /></ProtectedRoute>} />
      <Route path="/orders" element={<ProtectedRoute roles={['admin', 'staff']}><OrderList /></ProtectedRoute>} />
      <Route path="/orders/new" element={<ProtectedRoute roles={['admin', 'staff']}><NewOrder /></ProtectedRoute>} />
      <Route path="/orders/update" element={<ProtectedRoute roles={['admin', 'staff']}><UpdateOrderStatus /></ProtectedRoute>} />

      <Route path="/history/stock" element={<ProtectedRoute roles={['admin', 'staff']}><StockHistory /></ProtectedRoute>} />
      <Route path="/history/orders" element={<ProtectedRoute roles={['admin', 'staff']}><OrderHistory /></ProtectedRoute>} />
      <Route path="/whatsapp" element={<ProtectedRoute roles={['admin', 'staff']}><WhatsappMessages /></ProtectedRoute>} />
      <Route path="/payments" element={<ProtectedRoute roles={['admin', 'staff']}><Payments /></ProtectedRoute>} />
      <Route path="/orders/:id/payment" element={<ProtectedRoute roles={['admin', 'staff']}><PaymentQr mode="staff" /></ProtectedRoute>} />

      {/* Buyer portal */}
      <Route path="/my-orders" element={<ProtectedRoute roles={['buyer']}><MyOrders /></ProtectedRoute>} />
      <Route path="/my-orders/:id/pay" element={<ProtectedRoute roles={['buyer']}><PaymentQr mode="buyer" /></ProtectedRoute>} />

      {/* Default */}
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
    </Suspense>
  );
}
