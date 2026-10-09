import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAppSelector } from '../store';
import type { Role } from '../types';

/** Protege rutas: exige sesión iniciada y, opcionalmente, uno de los roles indicados */
export default function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { user, status, token, loggedOut } = useAppSelector((s) => s.auth);
  const location = useLocation();

  if (token && status !== 'ready') return <div className="auth"><Spin size="large" /></div>;
  if (!user && loggedOut) return <Navigate to="/" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
