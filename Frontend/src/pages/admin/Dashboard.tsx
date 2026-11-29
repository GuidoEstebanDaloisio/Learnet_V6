import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Skeleton } from 'antd';
import { adminApi } from '../../api';
import { errorMessage } from '../../api/client';
import PageHead from '../../components/PageHead';
import type { DashboardStats } from '../../types';
import { useLiveRefresh } from '../../utils/live';

function Stat({ value, label, onClick }: { value: number; label: string; onClick?: () => void }) {
  return (
    <div className="stat">
      <div className="stat__value">{value}</div>
      <div className="stat__label">{label}</div>
      {onClick && <Button type="link" style={{ padding: 0, marginTop: 6 }} onClick={onClick}>Ver</Button>}
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    adminApi.dashboard().then(setStats).catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(load, [load]);
  useLiveRefresh(['admin_request'], load); // se actualiza solo cuando llega una denuncia o un pedido de tema

  return (
    <div className="container page">
      <PageHead title="Dashboard" subtitle="Resumen de la plataforma." />
      {error && <Alert type="error" showIcon title={error} />}
      {!stats ? (
        !error && <Skeleton active />
      ) : (
        <>
          <h2 className="section-title">Usuarios</h2>
          <div className="stats">
            <Stat value={stats.users.student} label="Alumnos" onClick={() => navigate('/admin/usuarios?roles=student')} />
            <Stat value={stats.users.mentor} label="Mentores" onClick={() => navigate('/admin/usuarios?roles=mentor')} />
            <Stat value={stats.users.admin} label="Administradores" onClick={() => navigate('/admin/usuarios?roles=admin')} />
          </div>
          <h2 className="section-title" style={{ marginTop: 32 }}>Contenido y moderación</h2>
          <div className="stats">
            <Stat value={stats.topics} label="Temas para mentorías" onClick={() => navigate('/admin/temas')} />
            <Stat value={stats.pendingRequests.total} label="Solicitudes pendientes" onClick={() => navigate('/admin/solicitudes?filters=pending')} />
            <Stat value={stats.pendingRequests.report} label="Denuncias pendientes" onClick={() => navigate('/admin/solicitudes?filters=pending,report')} />
            <Stat value={stats.pendingRequests.topic} label="Pedidos de tema pendientes" onClick={() => navigate('/admin/solicitudes?filters=pending,topic')} />
          </div>
        </>
      )}
    </div>
  );
}
