import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Proxies from './pages/Proxies';
import ProxyForm from './pages/ProxyForm';
import Servers from './pages/Servers';
import Certificates from './pages/Certificates';
import Nodes from './pages/Nodes';
import Logs from './pages/Logs';
import Users from './pages/Users';
import Config from './pages/Config';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="page page-center">
        <div className="container-tight">
          <div className="text-center">
            <div className="spinner-border" />
          </div>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="proxies" element={<Proxies />} />
          <Route path="proxies/new" element={<ProxyForm />} />
          <Route path="proxies/:id/edit" element={<ProxyForm />} />
          <Route path="servers" element={<Servers />} />
          <Route path="certificates" element={<Certificates />} />
          <Route path="nodes" element={<Nodes />} />
          <Route path="logs" element={<Logs />} />
          <Route path="config" element={<Config />} />
          <Route path="users" element={<Users />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
