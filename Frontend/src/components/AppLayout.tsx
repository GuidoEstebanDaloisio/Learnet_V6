import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Drawer, Dropdown, Grid, Menu, type MenuProps } from 'antd';
import { LogoutOutlined, UserOutlined, EditOutlined, MenuOutlined } from '@ant-design/icons';
import { useAppDispatch, useCurrentUser } from '../store';
import { logout } from '../store/authSlice';
import { adminApi, sessionsApi } from '../api';
import { useLiveRefresh } from '../utils/live';
import { env } from '../config/env';
import UserAvatar from './UserAvatar';
import NotificationBell from './NotificationBell';
import { fullName, roleLabel } from '../utils/format';

function Brand() {
  return (
    <Link to="/" className="brand" aria-label={`${env.appName}, inicio`}>
      <svg className="brand__mark" viewBox="0 0 64 64" aria-hidden>
        <path d="M18 16v32h26" stroke="#FFD84D" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="44" cy="22" r="6" fill="#fff" />
      </svg>
      {env.appName}
    </Link>
  );
}

export default function AppLayout() {
  const user = useCurrentUser();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [pending, setPending] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const screens = Grid.useBreakpoint();
  const mobile = !screens.md;

  useEffect(() => setDrawer(false), [pathname]);

  // Cantidad de solicitudes pendientes (badge del menú): sesiones para el mentor, denuncias y temas para el admin
  const loadPending = useCallback(() => {
    if (user?.role === 'mentor') sessionsApi.pending().then((r) => setPending(r.length)).catch(() => undefined);
    if (user?.role === 'admin') adminApi.dashboard().then((r) => setPending(r.pendingRequests.total)).catch(() => undefined);
  }, [user?.role]);
  useEffect(loadPending, [loadPending, pathname]);
  // Se actualiza al instante cuando llega una notificación
  useLiveRefresh('all', loadPending);

  const items: MenuProps['items'] = !user
    ? [
        { key: '/', label: <Link to="/">Inicio</Link> },
        { key: '/explorar', label: <Link to="/explorar">Explorar mentores</Link> },
      ]
    : user.role === 'admin'
      ? [
          { key: '/admin', label: <Link to="/admin">Dashboard</Link> },
          { key: '/admin/usuarios', label: <Link to="/admin/usuarios">Usuarios</Link> },
          { key: '/admin/temas', label: <Link to="/admin/temas">Temas</Link> },
          {
            key: '/admin/solicitudes',
            label: (
              <Link to="/admin/solicitudes">
                Solicitudes <Badge count={pending} size="small" offset={[4, -2]} />
              </Link>
            ),
          },
          { key: '/explorar', label: <Link to="/explorar">Explorar mentores</Link> },
        ]
      : [
          { key: '/explorar', label: <Link to="/explorar">Explorar mentores</Link> },
          ...(user.role === 'mentor'
            ? [
                { key: '/mis-mentorias', label: <Link to="/mis-mentorias">Mis mentorías</Link> },
                {
                  key: '/solicitudes',
                  label: (
                    <Link to="/solicitudes">
                      Solicitudes <Badge count={pending} size="small" offset={[4, -2]} />
                    </Link>
                  ),
                },
              ]
            : []),
          { key: '/agenda', label: <Link to="/agenda">Agenda</Link> },
          { key: '/historial', label: <Link to="/historial">Historial</Link> },
        ];

  const selected = items
    .map((i) => String(i?.key))
    .filter((k) => (k === '/' ? pathname === '/' : pathname.startsWith(k)))
    .sort((a, b) => b.length - a.length)
    .slice(0, 1);

  const handleLogout = () => {
    dispatch(logout());
    navigate('/', { replace: true });
  };

  const userMenu: MenuProps['items'] = user
    ? [
        { key: 'name', label: <div><strong>{fullName(user)}</strong><div className="muted">{roleLabel[user.role]}</div></div>, disabled: true },
        { type: 'divider' },
        { key: 'profile', icon: <UserOutlined />, label: 'Mi perfil', onClick: () => navigate(`/perfil/${user._id}`) },
        { key: 'edit', icon: <EditOutlined />, label: 'Editar perfil', onClick: () => navigate('/perfil/editar') },
        { key: 'logout', icon: <LogoutOutlined />, label: 'Cerrar sesión', onClick: handleLogout },
      ]
    : [];

  return (
    <>
      <header className="app-header">
        <div className="container app-header__inner">
          <Brand />
          {!mobile && <Menu theme="dark" mode="horizontal" items={items} selectedKeys={selected} />}
          <div className="app-header__right">
            {user && <NotificationBell />}
            {user ? (
              <Dropdown menu={{ items: userMenu }} trigger={['click']} placement="bottomRight">
                <button aria-label="Menú de usuario" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
                  <UserAvatar user={user} size={38} />
                </button>
              </Dropdown>
            ) : mobile ? (
              <Button ghost onClick={() => navigate('/login')}>Ingresar</Button>
            ) : (
              <>
                <Button ghost onClick={() => navigate('/login')}>Iniciar sesión</Button>
                <Button onClick={() => navigate('/registro')} style={{ background: 'var(--c-highlight)', borderColor: 'var(--c-highlight)', color: 'var(--c-ink)' }}>
                  Registrarse
                </Button>
              </>
            )}
            {mobile && (
              <Button type="text" aria-label="Abrir menú" icon={<MenuOutlined style={{ color: '#fff', fontSize: 20 }} />} onClick={() => setDrawer(true)} />
            )}
          </div>
        </div>
      </header>
      <Drawer open={drawer} onClose={() => setDrawer(false)} placement="right" size={280} title={env.appName}>
        <Menu mode="vertical" items={items} selectedKeys={selected} style={{ border: 0 }} />
        {!user && (
          <Button block type="primary" style={{ marginTop: 16 }} onClick={() => navigate('/registro')}>
            Registrarse
          </Button>
        )}
      </Drawer>
      <main>
        <Outlet />
      </main>
    </>
  );
}
