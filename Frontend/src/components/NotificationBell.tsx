import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App, Badge, Button, Empty, Popover, Spin } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { notificationsApi } from '../api';
import { env } from '../config/env';
import { emitLive } from '../utils/live';
import { fmtAgo } from '../utils/format';
import type { AppNotification } from '../types';

/**
 * Las notificaciones llegan al instante por una conexión abierta con el servidor (Server-Sent Events).
 * Además, cada 60 s se consulta la lista por si la conexión se cortó sin que el navegador lo note.
 */
const POLL_MS = 60_000;
const RECONNECT_MS = 5_000;

/** Color del punto según el tipo de aviso: verde = buena noticia, rojo = rechazo o cancelación */
const tone = (type: AppNotification['type']) =>
  type.endsWith('rejected') || type.endsWith('cancelled')
    ? 'var(--c-danger)'
    : type.endsWith('requested') || type === 'admin_request'
      ? 'var(--c-ink)'
      : 'var(--c-success)';

export default function NotificationBell() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unread, setUnread] = useState(0);
  const { notification } = App.useApp();
  const openItemRef = useRef<(n: AppNotification) => void>(() => undefined);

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

  // Conexión en tiempo real: cada notificación nueva aparece en la campana y como aviso emergente
  useEffect(() => {
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let closed = false;

    const connect = async () => {
      try {
        const { ticket } = await notificationsApi.streamTicket();
        if (closed) return;
        source = new EventSource(`${env.apiUrl}/notifications/stream?ticket=${ticket}`);
        source.addEventListener('ready', () => load()); // por si llegó algo mientras se reconectaba
        source.addEventListener('notification', (e) => {
          const n = JSON.parse((e as MessageEvent).data) as AppNotification;
          setItems((list) => [n, ...(list ?? []).filter((x) => x._id !== n._id)].slice(0, 30));
          setUnread((u) => u + 1);
          emitLive(n);
          notification.open({
            key: n._id,
            title: n.title,
            description: n.message,
            placement: 'topRight',
            duration: 6,
            icon: <BellOutlined style={{ color: tone(n.type) }} />,
            onClick: () => {
              notification.destroy(n._id);
              openItemRef.current(n);
            },
            style: { cursor: n.link ? 'pointer' : undefined },
          });
        });
        source.onerror = () => {
          // El ticket es de un solo uso: se cierra y se vuelve a pedir uno nuevo
          source?.close();
          if (!closed) retry = setTimeout(connect, RECONNECT_MS);
        };
      } catch {
        if (!closed) retry = setTimeout(connect, RECONNECT_MS);
      }
    };
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      source?.close();
    };
  }, [load, notification]);

  const openItem = async (n: AppNotification) => {
    setOpen(false);
    if (!n.read) {
      setItems((list) => list?.map((x) => (x._id === n._id ? { ...x, read: true } : x)) ?? null);
      setUnread((u) => Math.max(0, u - 1));
      notificationsApi.markRead(n._id).catch(() => undefined);
    }
    if (n.link) navigate(n.link);
  };

  openItemRef.current = openItem;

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
