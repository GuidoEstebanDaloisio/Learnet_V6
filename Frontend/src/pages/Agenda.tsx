import { useCallback, useEffect, useMemo, useState } from 'react';
import { App, Button, Calendar, Card, DatePicker, Input, Popconfirm, Form, Modal, Select, Skeleton, Tag, Tooltip } from 'antd';
import { CalendarOutlined, LinkOutlined, PlusOutlined, CheckOutlined, StopOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { sessionsApi, unavailabilityApi } from '../api';
import { errorMessage } from '../api/client';
import { useCurrentUser } from '../store';
import PageHead from '../components/PageHead';
import EmptyState from '../components/EmptyState';
import SessionCard from '../components/SessionCard';
import OutOfServiceModal from '../components/modals/OutOfServiceModal';
import ExtraSessionModal from '../components/modals/ExtraSessionModal';
import { fmtDateTime, fmtPeriod, fmtTime } from '../utils/format';
import type { Session, Unavailability } from '../types';
import { validated } from '../utils/forms';
import { useLiveRefresh } from '../utils/live';

/** Etiqueta del calendario para un período fuera de servicio en un día dado */
function offLabel(u: Unavailability, d: Dayjs) {
  const start = dayjs(u.from).isAfter(d.startOf('day')) ? dayjs(u.from) : d.startOf('day');
  const end = dayjs(u.to).isBefore(d.add(1, 'day').startOf('day')) ? dayjs(u.to) : d.add(1, 'day').startOf('day');
  const wholeDay = start.isSame(d.startOf('day')) && end.isSame(d.add(1, 'day').startOf('day'));
  return wholeDay ? 'Fuera todo el día' : `Fuera ${start.format('HH:mm')} a ${end.isSame(d.add(1, 'day').startOf('day')) ? '24:00' : end.format('HH:mm')}`;
}

export default function Agenda() {
  const user = useCurrentUser()!;
  const isMentor = user.role === 'mentor';
  const { message } = App.useApp();
  const [data, setData] = useState<{ sessions: Session[]; unavailability: Unavailability[] } | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('nearest');
  const [selectedDay, setSelectedDay] = useState<Dayjs | null>(null);
  const [panel, setPanel] = useState<Dayjs>(dayjs());
  const [offOpen, setOffOpen] = useState(false);
  const [extraFor, setExtraFor] = useState<Session | null>(null);
  const [linkFor, setLinkFor] = useState<Session | null>(null);
  const [now, setNow] = useState(Date.now());
  const [linkForm] = Form.useForm();

  const load = useCallback(() => {
    sessionsApi.agenda({ search, sort }).then(setData).catch((e) => message.error(errorMessage(e)));
  }, [search, sort, message]);
  useEffect(load, [load]);
  useLiveRefresh(['session_accepted', 'session_scheduled', 'session_cancelled', 'session_finished'], load);

  // Reloj: habilita botones cuando llega la hora y, si al alumno se le liberó un link, recarga
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (data?.sessions.some((s) => s.linkLocked && new Date(s.date).getTime() <= now)) load();
  }, [now, data, load]);

  const sessions = useMemo(
    () => (data?.sessions ?? []).filter((s) => !selectedDay || dayjs(s.date).isSame(selectedDay, 'day')),
    [data, selectedDay],
  );

  const sessionsOn = (d: Dayjs) => (data?.sessions ?? []).filter((s) => dayjs(s.date).isSame(d, 'day'));
  const offOn = (d: Dayjs) => (data?.unavailability ?? []).filter((u) => dayjs(u.from).isBefore(d.endOf('day')) && dayjs(u.to).isAfter(d.startOf('day')));

  const finish = async (s: Session) => {
    try {
      await sessionsApi.finish(s._id);
      message.success('Sesión finalizada. El alumno ya puede calificarla.');
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const removeOff = async (u: Unavailability) => {
    try {
      await unavailabilityApi.remove(u._id);
      message.success('Volviste a estar disponible en ese período');
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const saveLink = async () => {
    const vals = await validated(linkForm);
    if (!vals) return;
    const { meetingLink } = vals;
    try {
      await sessionsApi.updateLink(linkFor!._id, meetingLink);
      message.success('Link actualizado');
      setLinkFor(null);
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const actionsFor = (s: Session) => {
    const started = new Date(s.date).getTime() <= now;
    const join = (
      <Tooltip title={!isMentor && !started ? `Se habilita el ${fmtDateTime(s.date)}` : undefined}>
        <Button type="primary" icon={<LinkOutlined />} disabled={(!isMentor && !started) || !s.meetingLink} href={s.meetingLink || undefined} target="_blank" rel="noreferrer">
          Entrar a la reunión
        </Button>
      </Tooltip>
    );
    if (!isMentor) return join;
    return (
      <>
        {join}
        <Button onClick={() => { linkForm.setFieldsValue({ meetingLink: s.meetingLink }); setLinkFor(s); }}>Cambiar link</Button>
        <Button icon={<PlusOutlined />} onClick={() => setExtraFor(s)}>Programar nueva sesión</Button>
        <Tooltip title={!started ? 'Disponible cuando empiece la sesión' : undefined}>
          <Popconfirm title="¿Finalizar esta sesión?" okText="Finalizar" cancelText="Cancelar" onConfirm={() => finish(s)} disabled={!started}>
            <Button icon={<CheckOutlined />} disabled={!started}>Finalizar sesión</Button>
          </Popconfirm>
        </Tooltip>
      </>
    );
  };

  return (
    <div className="container page">
      <PageHead
        title="Agenda de sesiones"
        subtitle="Tus sesiones confirmadas y próximas."
        actions={isMentor && <Button icon={<StopOutlined />} onClick={() => setOffOpen(true)}>Indicar período fuera de servicio</Button>}
      />
      <div className="agenda">
        <section aria-label="Sesiones">
          <div className="toolbar">
            <Input.Search className="grow" placeholder="Buscar sesión" allowClear onSearch={setSearch} />
            <Select value={sort} onChange={setSort} style={{ width: 150 }} options={[{ value: 'nearest', label: 'Más próximas' }, { value: 'farthest', label: 'Más lejanas' }]} />
          </div>
          {selectedDay && (
            <div style={{ marginBottom: 12 }}>
              <Tag closable onClose={() => setSelectedDay(null)} color="blue" icon={<CalendarOutlined />}>
                {selectedDay.format('dddd DD/MM')}
              </Tag>
            </div>
          )}
          {!data ? (
            <Skeleton active />
          ) : sessions.length === 0 ? (
            <EmptyState title={selectedDay ? 'No tenés nada programado ese día' : 'No tenés sesiones programadas'} />
          ) : (
            <div className="session-list">
              {sessions.map((s) => (
                <SessionCard key={s._id} session={s} viewerRole={user.role} actions={actionsFor(s)} />
              ))}
            </div>
          )}
        </section>

        <section aria-label="Calendario">
          <Card>
            <Calendar
              className={selectedDay?.isSame(panel, 'month') ? undefined : 'cal--no-selection'}
              value={selectedDay && selectedDay.isSame(panel, 'month') ? selectedDay : panel}
              onSelect={(d, info) => {
                if (info.source !== 'date') return;
                setSelectedDay(selectedDay && d.isSame(selectedDay, 'day') ? null : d);
                if (!d.isSame(panel, 'month')) setPanel(d); // clic en un día gris del mes anterior/siguiente
              }}
              headerRender={() => (
                <div className="cal-header">
                  <Button aria-label="Mes anterior" icon={<LeftOutlined />} onClick={() => setPanel(panel.subtract(1, 'month'))} />
                  <DatePicker
                    picker="month"
                    allowClear={false}
                    value={panel}
                    onChange={(d) => d && setPanel(d)}
                    format={(d) => d.format('MMMM YYYY').replace(/^./, (c) => c.toUpperCase())}
                    variant="borderless"
                    suffixIcon={null}
                    className="cal-header__month"
                    aria-label="Elegir mes"
                  />
                  <Button aria-label="Mes siguiente" icon={<RightOutlined />} onClick={() => setPanel(panel.add(1, 'month'))} />
                  <Button onClick={() => setPanel(dayjs())} disabled={panel.isSame(dayjs(), 'month')} style={{ marginLeft: 'auto' }}>
                    Hoy
                  </Button>
                </div>
              )}
              cellRender={(d, info) => {
                if (info.type !== 'date') return info.originNode;
                const ss = sessionsOn(d);
                const offs = isMentor ? offOn(d) : [];
                if (!ss.length && !offs.length) return null;
                return (
                  <div className="cal-cell">
                    {ss.slice(0, 2).map((s) => (
                      <span key={s._id} className="cal-dot cal-dot--session">{fmtTime(s.date)} {s.mentorship?.title}</span>
                    ))}
                    {ss.length > 2 && <span className="cal-dot cal-dot--session">+{ss.length - 2} más</span>}
                    {offs.map((u) => (
                      <Popconfirm
                        key={u._id}
                        title="Fuera de servicio"
                        description={`${fmtPeriod(u)}. ¿Volver a estar disponible?`}
                        okText="Volver a disponible"
                        cancelText="Cerrar"
                        onConfirm={() => removeOff(u)}
                      >
                        <span className="cal-dot cal-dot--off" role="button" tabIndex={0} onClick={(e) => e.stopPropagation()}>
                          {offLabel(u, d)}
                        </span>
                      </Popconfirm>
                    ))}
                  </div>
                );
              }}
            />
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, marginTop: 8 }}>
              <span><span className="cal-dot cal-dot--session">■</span> Sesión</span>
              {isMentor && <span><span className="cal-dot cal-dot--off">■</span> Fuera de servicio (clic para quitar)</span>}
              <span className="muted">Día vacío: nada programado</span>
            </div>
          </Card>
        </section>
      </div>

      <OutOfServiceModal open={offOpen} onClose={() => setOffOpen(false)} onDone={() => { setOffOpen(false); load(); }} />
      <ExtraSessionModal base={extraFor} onClose={() => setExtraFor(null)} onDone={() => { setExtraFor(null); load(); }} />
      <Modal open={!!linkFor} title="Cambiar link de la reunión" okText="Guardar link" cancelText="Cancelar" onOk={saveLink} onCancel={() => setLinkFor(null)} forceRender>
        <Form form={linkForm} name="changeLink" layout="vertical">
          <Form.Item name="meetingLink" label="Link" rules={[{ required: true, type: 'url', message: 'Ingresá un link válido' }]}>
            <Input placeholder="https://meet.google.com/…" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
