import { useCallback, useEffect, useState } from 'react';
import { App, Button, Input, Segmented, Select, Skeleton, Tag } from 'antd';
import { StarOutlined } from '@ant-design/icons';
import { sessionsApi } from '../api';
import { errorMessage } from '../api/client';
import { useCurrentUser } from '../store';
import PageHead from '../components/PageHead';
import EmptyState from '../components/EmptyState';
import SessionCard from '../components/SessionCard';
import RateModal from '../components/modals/RateModal';
import type { Session } from '../types';
import { useLiveRefresh } from '../utils/live';

export default function History() {
  const user = useCurrentUser()!;
  const { message } = App.useApp();
  const [items, setItems] = useState<Session[] | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [rating, setRating] = useState<Session | null>(null);

  const load = useCallback(() => {
    sessionsApi.history({ search, status, sort }).then(setItems).catch((e) => message.error(errorMessage(e)));
  }, [search, status, sort, message]);
  useEffect(load, [load]);
  useLiveRefresh(['session_accepted', 'session_scheduled', 'session_cancelled', 'session_finished'], load);

  return (
    <div className="container page" style={{ maxWidth: 900 }}>
      <PageHead title="Historial de sesiones" subtitle="Tus sesiones programadas y finalizadas." />
      <div className="toolbar">
        <Input.Search className="grow" placeholder={`Buscar por mentoría, tema o ${user.role === 'mentor' ? 'alumno' : 'mentor'}`} allowClear onSearch={setSearch} />
        <Segmented
          value={status}
          onChange={(v) => setStatus(String(v))}
          options={[
            { value: 'all', label: 'Todas' },
            { value: 'scheduled', label: 'Programadas' },
            { value: 'finished', label: 'Finalizadas' },
          ]}
        />
        <Select value={sort} onChange={setSort} style={{ width: 160 }} options={[{ value: 'newest', label: 'Más nuevas' }, { value: 'oldest', label: 'Más antiguas' }]} />
      </div>
      {!items ? (
        <Skeleton active />
      ) : items.length === 0 ? (
        <EmptyState title="No hay sesiones para mostrar">
          {user.role === 'student' ? 'Buscá un mentor y solicitá tu primera sesión.' : 'Cuando aceptes solicitudes aparecerán acá.'}
        </EmptyState>
      ) : (
        <div className="session-list">
          {items.map((s) => (
            <SessionCard
              key={s._id}
              session={s}
              viewerRole={user.role}
              actions={
                user.role === 'student' && s.status === 'finished' ? (
                  s.reviewed ? (
                    <Tag color="gold">Ya calificaste</Tag>
                  ) : (
                    <Button type="primary" icon={<StarOutlined />} onClick={() => setRating(s)}>Calificar</Button>
                  )
                ) : undefined
              }
            />
          ))}
        </div>
      )}
      <RateModal session={rating} onClose={() => setRating(null)} onDone={() => { setRating(null); load(); }} />
    </div>
  );
}
