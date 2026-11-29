import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Space, Tag } from 'antd';
import UserAvatar from './UserAvatar';
import TopicChips from './TopicChips';
import { fmtDateTime, fmtTime, fullName, sessionStatusLabel } from '../utils/format';
import { statusColors } from '../theme/theme';
import type { Role, Session } from '../types';

interface Props {
  session: Session;
  viewerRole: Role;
  actions?: ReactNode;
}

/** Tarjeta de sesión usada en Historial y Agenda */
export default function SessionCard({ session: s, viewerRole, actions }: Props) {
  const navigate = useNavigate();
  const other = viewerRole === 'mentor' ? s.student : s.mentor;
  const otherLabel = viewerRole === 'mentor' ? 'Alumno' : 'Mentor';

  return (
    <Card size="small" styles={{ body: { padding: 18 } }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="session-card__when">
          {fmtDateTime(s.date)} a {fmtTime(s.endDate)}
        </span>
        <Tag color={statusColors[s.status]} style={{ marginInlineEnd: 0 }}>{sessionStatusLabel[s.status]}</Tag>
      </div>
      <h3 style={{ fontSize: 18, margin: '8px 0 4px' }}>{s.mentorship?.title ?? 'Mentoría eliminada'}</h3>
      {s.mentorship?.description && <p className="clamp-3" style={{ margin: '0 0 10px' }}>{s.mentorship.description}</p>}
      {s.mentorship && <TopicChips topics={s.mentorship.topics} />}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginTop: 14 }}>
        <Space>
          <UserAvatar user={other} size={34} />
          <div style={{ lineHeight: 1.2 }}>
            <div className="muted" style={{ fontSize: 12 }}>{otherLabel}</div>
            <strong>{fullName(other)}</strong>
          </div>
          {other && <Button size="small" type="link" onClick={() => navigate(`/perfil/${other._id}`)}>Ver perfil</Button>}
        </Space>
        {actions && <Space wrap>{actions}</Space>}
      </div>
    </Card>
  );
}
