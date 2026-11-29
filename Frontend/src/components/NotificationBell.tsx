import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Badge, Button, Empty, Popover, Spin } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { notificationsApi } from '../api';
import { fmtAgo } from '../utils/format';
import type { AppNotification } from '../types';

/** Cada cuánto se buscan notificaciones nuevas mientras la página está abierta */
const POLL_MS = 30_000;

/** Color del punto según el tipo de aviso: verde = buena noticia, rojo = rechazo o cancelación */
const tone = (type: AppNotification['type']) =>
  type.endsWith('rejected') || type.endsWith('cancelled') ? 'var(--c-danger)' : type.endsWith('requested') ? 'var(--c-ink)' : 'var(--c-success)';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unread, setUnread] = useState(0);

  const load = useCallback(() => {
    notificationsApi
      .mine()
      .then((r) => {
        setItems(r.items);
        setUnread(r.unread);
      })
      .catch(() => undefined);
  }, []);

  // Al cambiar de página, al abrir la campana y cada 30 segundos
  useEffect(load, [load, pathname]);
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === 'visible' && load(), POLL_MS);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const openItem = async (n: AppNotification) => {
    setOpen(false);
    if (!n.read) {
      setItems((list) => list?.map((x) => (x._id === n._id ? { ...x, read: true } : x)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
      notificationsApi.markRead(n._id).catch(() => undefined);
    }
    if (n.link) navigate(n.link);
  };

  const markAll = async () => {
    await notificationsApi.markAllRead().catch(() => undefined);
    setItems((list) => list?.map((x) => ({ ...x, read: true })) ?? null);
    setUnread(0);
  };

  const content = (
    <div className="notif">
      <div className="notif__head">
        <strong>Notificaciones</strong>
        {unread > 0 && (
          <Button type="link" size="small" onClick={markAll} style={{ padding: 0 }}>
            Marcar todas como leídas
          </Button>
        )}
      </div>
      {!items ? (
        <div style={{ padding: 24, textAlign: 'center' }}><Spin /></div>
      ) : items.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No tenés notificaciones" style={{ padding: '16px 0' }} />
      ) : (
        <ul className="notif__list">
          {items.map((n) => (
            <li key={n._id}>
              <button type="button" className={`notif__item ${n.read ? '' : 'notif__item--unread'}`} onClick={() => openItem(n)}>
                <span className="notif__dot" style={{ background: n.read ? 'transparent' : tone(n.type) }} aria-hidden />
                <span className="notif__body">
                  <span className="notif__title">{n.title}</span>
                  {n.message && <span className="notif__msg">{n.message}</span>}
                  <span className="notif__when">{fmtAgo(n.createdAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <Popover content={content} trigger="click" placement="bottomRight" open={open} onOpenChange={setOpen} arrow={false} rootClassName="notif-popover" styles={{ container: { padding: 0 } }}>
      <button type="button" className="notif-bell" aria-label={unread ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'}>
        <Badge count={unread} size="small" offset={[-2, 4]}>
          <BellOutlined style={{ fontSize: 22, color: '#fff' }} />
        </Badge>
      </button>
    </Popover>
  );
}
