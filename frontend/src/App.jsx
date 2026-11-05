import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/useAuth';
import { homeFor } from './utils/format';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import UserManagement from './pages/UserManagement';
import RegisterBuyer from './pages/RegisterBuyer';
import UserForm from './pages/UserForm';
import Payments from './pages/Payments';
import PaymentQr from './pages/PaymentQr';
import MyOrders from './pages/MyOrders';
import AiCountFlow from './pages/AiCountFlow';
import StockHistory from './pages/StockHistory';
import OrderHistory from './pages/OrderHistory';
import StockList from './pages/StockList';
import UpdateStock from './pages/UpdateStock';
import OrderList from './pages/OrderList';
import UpdateOrderStatus from './pages/UpdateOrderStatus';
import OrderTracking from './pages/OrderTracking';
import AppLayout from './components/layout/AppLayout';
import Spinner from './components/ui/Spinner';

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  if (loading) return <Spinner fullPage />;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return <AppLayout>{children}</AppLayout>;
};

// Sends people to the right home page for their role (buyers have no dashboard)
const HomeRedirect = () => {
  const { user } = useAuth();
  return <Navigate to={user ? homeFor(user.role) : '/login'} replace />;
};

export default function App() {
  return (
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
      <Route path="/stock/update" element={<ProtectedRoute roles={['admin', 'staff']}><UpdateStock /></ProtectedRoute>} />
      <Route path="/stock/ai/stock-in" element={<ProtectedRoute roles={['admin', 'staff']}><AiCountFlow mode="stock_in" /></ProtectedRoute>} />
      <Route path="/stock/ai/opname" element={<ProtectedRoute roles={['admin', 'staff']}><AiCountFlow mode="opname" /></ProtectedRoute>} />
      <Route path="/orders" element={<ProtectedRoute roles={['admin', 'staff']}><OrderList /></ProtectedRoute>} />
      <Route path="/orders/update" element={<ProtectedRoute roles={['admin', 'staff']}><UpdateOrderStatus /></ProtectedRoute>} />

      <Route path="/history/stock" element={<ProtectedRoute roles={['admin', 'staff']}><StockHistory /></ProtectedRoute>} />
      <Route path="/history/orders" element={<ProtectedRoute roles={['admin', 'staff']}><OrderHistory /></ProtectedRoute>} />
      <Route path="/payments" element={<ProtectedRoute roles={['admin', 'staff']}><Payments /></ProtectedRoute>} />
      <Route path="/orders/:id/payment" element={<ProtectedRoute roles={['admin', 'staff']}><PaymentQr mode="staff" /></ProtectedRoute>} />

      {/* Buyer portal */}
      <Route path="/my-orders" element={<ProtectedRoute roles={['buyer']}><MyOrders /></ProtectedRoute>} />
      <Route path="/my-orders/:id/pay" element={<ProtectedRoute roles={['buyer']}><PaymentQr mode="buyer" /></ProtectedRoute>} />

      {/* Default */}
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
