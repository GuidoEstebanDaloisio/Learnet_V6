import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App, Button, Card, Form, Input, Modal, Skeleton, Space } from 'antd';
import { sessionsApi } from '../api';
import { errorMessage } from '../api/client';
import PageHead from '../components/PageHead';
import EmptyState from '../components/EmptyState';
import UserAvatar from '../components/UserAvatar';
import TopicChips from '../components/TopicChips';
import { fmtDateTime, fullName } from '../utils/format';
import type { Session } from '../types';
import { validated } from '../utils/forms';
import { useLiveRefresh } from '../utils/live';

/** Solicitudes de sesión recibidas (solo mentores) */
export default function Requests() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [items, setItems] = useState<Session[] | null>(null);
  const [accepting, setAccepting] = useState<Session | null>(null);
  const [form] = Form.useForm();
  const [rejecting, setRejecting] = useState<Session | null>(null);
  const [rejectForm] = Form.useForm();

  const load = useCallback(() => {
    sessionsApi.pending().then(setItems).catch((e) => message.error(errorMessage(e)));
  }, [message]);
  useEffect(load, [load]);
  useLiveRefresh(['session_requested'], load);

  const accept = async () => {
    const vals = await validated(form);
    if (!vals) return;
    const { meetingLink } = vals;
    try {
      await sessionsApi.accept(accepting!._id, meetingLink);
      message.success('Sesión confirmada. Ya está en tu agenda.');
      setAccepting(null);
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const reject = async () => {
    const v = await validated(rejectForm);
    if (!v) return;
    try {
      await sessionsApi.reject(rejecting!._id, v.reason?.trim() || undefined);
      message.success('Solicitud rechazada. Se le avisó al alumno.');
      setRejecting(null);
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <div className="container page">
      <PageHead title="Solicitudes" subtitle="Pedidos de sesión de tus alumnos. Al aceptar, ingresá el link de la videollamada." />
      {!items ? (
        <Skeleton active />
      ) : items.length === 0 ? (
        <EmptyState title="No tenés solicitudes pendientes">Cuando un alumno pida una sesión la vas a ver acá.</EmptyState>
      ) : (
        <div className="session-list">
          {items.map((s) => (
            <Card key={s._id}>
              <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <Space align="center" style={{ minWidth: 220 }}>
                  <UserAvatar user={s.student} size={48} />
                  <div>
                    <div className="muted" style={{ fontSize: 13 }}>Alumno</div>
                    <a onClick={() => s.student && navigate(`/perfil/${s.student._id}`)} style={{ fontWeight: 700, cursor: 'pointer' }}>
                      {fullName(s.student)}
                    </a>
                  </div>
                </Space>
                <div style={{ flex: '1 1 320px' }}>
                  <div className="session-card__when">{fmtDateTime(s.date)}</div>
                  <h3 style={{ fontSize: 18, marginTop: 4 }}>{s.mentorship?.title}</h3>
                  <p style={{ margin: '4px 0 10px' }}>{s.mentorship?.description}</p>
                  {s.mentorship && <TopicChips topics={s.mentorship.topics} />}
                  {s.message && (
                    <blockquote style={{ margin: '12px 0 0', padding: '8px 12px', background: 'var(--c-highlight-soft)', borderRadius: 8 }}>
                      “{s.message}”
                    </blockquote>
                  )}
                </div>
                <Space>
                  <Button type="primary" onClick={() => { form.resetFields(); setAccepting(s); }}>Aceptar</Button>
                  <Button danger onClick={() => { rejectForm.resetFields(); setRejecting(s); }}>Rechazar</Button>
                </Space>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!accepting} title="Aceptar solicitud" okText="Confirmar sesión" cancelText="Cancelar" onOk={accept} onCancel={() => setAccepting(null)} forceRender>
        {accepting && (
          <p>
            <strong>{accepting.mentorship?.title}</strong> con {fullName(accepting.student)}, {fmtDateTime(accepting.date)}
          </p>
        )}
        <Form form={form} layout="vertical">
          <Form.Item
            name="meetingLink"
            label="Link de la reunión"
            rules={[{ required: true, type: 'url', message: 'Ingresá un link válido, por ejemplo https://meet.google.com/…' }]}
          >
            <Input placeholder="https://meet.google.com/abc-defg-hij" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal open={!!rejecting} title="Rechazar solicitud" okText="Rechazar" okButtonProps={{ danger: true }} cancelText="Cancelar" onOk={reject} onCancel={() => setRejecting(null)} forceRender>
        {rejecting && (
          <p>
            <strong>{rejecting.mentorship?.title}</strong> con {fullName(rejecting.student)}, {fmtDateTime(rejecting.date)}
          </p>
        )}
        <Form form={rejectForm} name="rejectSession" layout="vertical">
          <Form.Item name="reason" label="Motivo (opcional)" extra="El alumno lo va a ver en sus notificaciones.">
            <Input.TextArea rows={3} maxLength={500} showCount placeholder="Por ejemplo: ese día no estoy disponible, probá la semana siguiente" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
