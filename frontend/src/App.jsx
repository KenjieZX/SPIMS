import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/useAuth';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import UserManagement from './pages/UserManagement';
import RegisterBuyer from './pages/RegisterBuyer';
import UserForm from './pages/UserForm';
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
  if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <AppLayout>{children}</AppLayout>;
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
      <Route path="/orders" element={<ProtectedRoute roles={['admin', 'staff']}><OrderList /></ProtectedRoute>} />
      <Route path="/orders/update" element={<ProtectedRoute roles={['admin', 'staff']}><UpdateOrderStatus /></ProtectedRoute>} />

      {/* Default */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
