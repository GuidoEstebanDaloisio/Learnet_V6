import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { useAppDispatch } from './store';
import { restoreSession } from './store/authSlice';
import AppLayout from './components/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Explore from './pages/Explore';
import Profile from './pages/Profile';
import EditProfile from './pages/EditProfile';
import MyMentorships from './pages/MyMentorships';
import Requests from './pages/Requests';
import History from './pages/History';
import Agenda from './pages/Agenda';
import Dashboard from './pages/admin/Dashboard';
import Users from './pages/admin/Users';
import Topics from './pages/admin/Topics';
import AdminRequests from './pages/admin/AdminRequests';
import NotFound from './pages/NotFound';

export default function App() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(restoreSession());
  }, [dispatch]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          {/* Públicas */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Register />} />
          <Route path="/explorar" element={<Explore />} />

          {/* Cualquier usuario con login */}
          <Route element={<ProtectedRoute />}>
            <Route path="/perfil/editar" element={<EditProfile />} />
            <Route path="/perfil/:id" element={<Profile />} />
          </Route>

          {/* Mentores y alumnos */}
          <Route element={<ProtectedRoute roles={['mentor', 'student']} />}>
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/historial" element={<History />} />
          </Route>

          {/* Solo mentores */}
          <Route element={<ProtectedRoute roles={['mentor']} />}>
            <Route path="/mis-mentorias" element={<MyMentorships />} />
            <Route path="/solicitudes" element={<Requests />} />
          </Route>

          {/* Solo administradores */}
          <Route element={<ProtectedRoute roles={['admin']} />}>
            <Route path="/admin" element={<Dashboard />} />
            <Route path="/admin/usuarios" element={<Users />} />
            <Route path="/admin/temas" element={<Topics />} />
            <Route path="/admin/solicitudes" element={<AdminRequests />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
