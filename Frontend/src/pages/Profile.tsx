import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { App, Alert, Button, Card, Result, Skeleton, Switch, Tag } from 'antd';
import { EditOutlined, FlagOutlined } from '@ant-design/icons';
import { usersApi } from '../api';
import { errorMessage } from '../api/client';
import { useAppDispatch, useCurrentUser } from '../store';
import { setUser } from '../store/authSlice';
import UserAvatar from '../components/UserAvatar';
import RatingStars from '../components/RatingStars';
import TopicChips from '../components/TopicChips';
import ReportModal from '../components/modals/ReportModal';
import RequestSessionModal from '../components/modals/RequestSessionModal';
import EmptyState from '../components/EmptyState';
import { DAYS, fmtBirth, fmtDate, fmtPrice, fullName, roleLabel } from '../utils/format';
import type { Mentorship, Review, User } from '../types';

export default function Profile() {
  const { id } = useParams();
  const me = useCurrentUser();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [data, setData] = useState<{ user: User; mentorships?: Mentorship[]; reviews?: Review[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState<User | null>(null);
  const [requesting, setRequesting] = useState<Mentorship | null>(null);

  const load = useCallback(() => {
    setData(null);
    setError(null);
    usersApi.profile(id!).then(setData).catch((e) => setError(errorMessage(e)));
  }, [id]);
  useEffect(load, [load]);

  if (error) return <div className="container page"><Result status="404" title="No pudimos abrir este perfil" subTitle={error} extra={<Button onClick={() => navigate(-1)}>Volver</Button>} /></div>;
  if (!data) return <div className="container page"><Skeleton avatar active paragraph={{ rows: 6 }} /></div>;

  const { user, mentorships = [], reviews = [] } = data;
  const isSelf = me?._id === user._id;
  const isMentor = user.role === 'mentor';

  const toggleAvailable = async (available: boolean) => {
    const form = new FormData();
    form.append('available', String(available));
    try {
      const updated = await usersApi.updateMe(form);
      dispatch(setUser(updated));
      setData({ ...data, user: { ...user, available } });
      message.success(available ? 'Ahora figurás como disponible' : 'Ya no vas a recibir nuevas solicitudes');
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const schedule = [...(user.schedule ?? [])].sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || a.from.localeCompare(b.from));

  return (
    <div className="container page">
      <div className="profile-head">
        <UserAvatar user={user} size={112} />
        <div>
          <Tag color={user.role === 'admin' ? 'gold' : user.role === 'mentor' ? 'blue' : 'green'}>{roleLabel[user.role]}</Tag>
          <h1 style={{ marginTop: 6 }}>{fullName(user)}</h1>
          {isMentor && (
            <div style={{ marginTop: 8 }}>
              <RatingStars value={user.ratingAvg} count={user.ratingCount} size="medium" />
            </div>
          )}
        </div>
        <div className="profile-head__actions">
          {isSelf && <Button icon={<EditOutlined />} onClick={() => navigate('/perfil/editar')}>Editar perfil</Button>}
          {!isSelf && <Button danger icon={<FlagOutlined />} onClick={() => setReporting(user)}>Denunciar</Button>}
        </div>
      </div>

      <div className="profile-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {isMentor && (
            <Card>
              <h2 className="section-title">Experiencia</h2>
              <p style={{ whiteSpace: 'pre-line', marginTop: 0 }}>{user.experience}</p>
              <h2 className="section-title" style={{ marginTop: 20 }}>Sobre mí</h2>
              <p style={{ whiteSpace: 'pre-line', margin: 0 }}>{user.about}</p>
            </Card>
          )}
          {isMentor && (
            <Card>
              <h2 className="section-title">Mentorías</h2>
              {mentorships.length === 0 && <EmptyState title="Todavía no publicó mentorías" />}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {mentorships.map((m) => (
                  <div key={m._id} style={{ border: '1px solid var(--c-grid)', borderRadius: 12, padding: 16 }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: 18 }}>{m.title}</h3>
                      {me?.role === 'student' && (
                        <Button type="primary" disabled={user.available === false} onClick={() => setRequesting(m)}>
                          Solicitar
                        </Button>
                      )}
                    </div>
                    <p style={{ margin: '6px 0 10px' }}>{m.description}</p>
                    <TopicChips topics={m.topics} />
                  </div>
                ))}
              </div>
              {me?.role === 'student' && user.available === false && (
                <Alert style={{ marginTop: 16 }} type="warning" showIcon title="Este mentor no está tomando solicitudes por ahora." />
              )}
            </Card>
          )}
          {isMentor && (
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
                <span className="rating-big">{(user.ratingAvg ?? 0).toFixed(1)}</span>
                <div>
                  <h2 className="section-title" style={{ margin: 0 }}>Valoraciones</h2>
                  <span className="muted">{reviews.length === 1 ? '1 reseña de alumnos' : `${reviews.length} reseñas de alumnos`}</span>
                </div>
              </div>
              {reviews.length === 0 && <EmptyState title="Todavía no tiene reseñas" />}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {reviews.map((r) => (
                  <div key={r._id} style={{ display: 'flex', gap: 12 }}>
                    <UserAvatar user={r.student} size={40} />
                    <div>
                      <strong>{fullName(r.student)}</strong> <span className="muted">· {fmtDate(r.createdAt)}</span>
                      <RatingStars value={r.rating} />
                      {r.mentorship && <div className="muted" style={{ fontSize: 13 }}>{r.mentorship.title}</div>}
                      {r.comment && <p style={{ margin: '4px 0 0' }}>{r.comment}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
          {!isMentor && (
            <Card>
              <h2 className="section-title">Datos</h2>
              <PersonalFacts user={user} showCredential={isSelf && user.role === 'admin'} />
            </Card>
          )}
        </div>

        {isMentor && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            <Card>
              <div style={{ fontFamily: 'var(--f-heading)', fontWeight: 800, fontSize: 30, color: 'var(--c-ink)' }}>{fmtPrice(user.price)}</div>
              <div className="muted">por mentoría</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
                {isSelf ? (
                  <>
                    <Switch checked={user.available !== false} onChange={toggleAvailable} />
                    <span>{user.available !== false ? 'Disponible' : 'No disponible'}</span>
                  </>
                ) : (
                  <Tag color={user.available !== false ? 'green' : 'red'}>{user.available !== false ? 'Disponible' : 'No disponible'}</Tag>
                )}
              </div>
            </Card>
            <Card>
              <h2 className="section-title">Horario</h2>
              {schedule.length ? (
                <dl className="facts">
                  {schedule.map((s, i) => (
                    <div key={i} style={{ display: 'contents' }}>
                      <dt>{DAYS[s.day]}</dt>
                      <dd>{s.from} a {s.to}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <span className="muted">Sin horario cargado</span>
              )}
            </Card>
            <Card>
              <h2 className="section-title">Datos</h2>
              <PersonalFacts user={user} showCredential={false} />
            </Card>
          </div>
        )}
      </div>

      <ReportModal user={reporting} onClose={() => setReporting(null)} />
      <RequestSessionModal mentorship={requesting} onClose={() => setRequesting(null)} />
    </div>
  );
}

function PersonalFacts({ user, showCredential }: { user: User; showCredential: boolean }) {
  return (
    <dl className="facts">
      <dt>Mail</dt>
      <dd style={{ wordBreak: 'break-all' }}>{user.email}</dd>
      <dt>Nacimiento</dt>
      <dd>{fmtBirth(user.birthDate)}</dd>
      <dt>Ingreso</dt>
      <dd>{fmtDate(user.createdAt)}</dd>
      {showCredential && (
        <>
          <dt>Credencial</dt>
          <dd>{user.credential}</dd>
        </>
      )}
    </dl>
  );
}
