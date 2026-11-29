import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { App, Button, Checkbox, Descriptions, Form, Input, Modal, Popconfirm, Select, Space, Spin, Table, Tag, Tooltip } from 'antd';
import { EyeOutlined } from '@ant-design/icons';
import { requestsApi } from '../../api';
import { errorMessage } from '../../api/client';
import PageHead from '../../components/PageHead';
import { fmtDateTime, fullName } from '../../utils/format';
import { statusColors } from '../../theme/theme';
import type { AdminRequest, UserRef } from '../../types';
import { validated } from '../../utils/forms';
import { useLiveRefresh } from '../../utils/live';

const FILTERS = [
  { value: 'pending', label: 'Pendientes' },
  { value: 'completed', label: 'Completadas' },
  { value: 'report', label: 'Denuncias' },
  { value: 'topic', label: 'Pedido de temas' },
];
const TYPE_LABEL = { report: 'Denuncia', topic: 'Pedido de tema' };
const STATUS_LABEL = { pending: 'Pendiente', completed: 'Completada', rejected: 'Rechazada' };

const asUser = (u: AdminRequest['requester'] | AdminRequest['reportedUser']) => (u && typeof u === 'object' ? (u as NonNullable<UserRef>) : null);

export default function AdminRequests() {
  const { message } = App.useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [items, setItems] = useState<AdminRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<string[]>(params.get('filters')?.split(',').filter(Boolean) ?? ['pending']);
  const [sort, setSort] = useState('newest');
  const [viewId, setViewId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminRequest | null>(null);
  const [topicForm] = Form.useForm();
  const [rejectForm] = Form.useForm();
  const [rejecting, setRejecting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    requestsApi.list({ search, filters, sort }).then(setItems).catch((e) => message.error(errorMessage(e))).finally(() => setLoading(false));
  }, [search, filters, sort, message]);
  useEffect(load, [load]);
  useLiveRefresh(['admin_request'], load);

  useEffect(() => {
    if (!viewId) return setDetail(null);
    requestsApi
      .get(viewId)
      .then((r) => {
        setDetail(r);
        if (r.type === 'topic') topicForm.setFieldsValue({ name: r.topicName, description: r.topicDescription });
      })
      .catch((e) => message.error(errorMessage(e)));
  }, [viewId, topicForm, message]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      message.success(ok);
      setViewId(null);
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const pending = detail?.status === 'pending';
  const reported = asUser(detail?.reportedUser);
  const requester = asUser(detail?.requester);

  let footer: React.ReactNode = [<Button key="c" onClick={() => setViewId(null)}>Cerrar</Button>];
  if (detail && pending && detail.type === 'report')
    footer = [
      <Popconfirm
        key="del"
        title={`¿Eliminar a ${detail.reportedUserName}?`}
        description="Se borra la cuenta y se finaliza la denuncia."
        okText="Eliminar usuario"
        okButtonProps={{ danger: true }}
        cancelText="Cancelar"
        onConfirm={() => run(() => requestsApi.deleteReported(detail._id), 'Usuario eliminado y denuncia finalizada')}
      >
        <Button danger disabled={!reported}>Eliminar usuario denunciado</Button>
      </Popconfirm>,
      <Button key="fin" type="primary" onClick={() => run(() => requestsApi.complete(detail._id), 'Solicitud finalizada')}>Finalizar solicitud</Button>,
    ];
  if (detail && pending && detail.type === 'topic')
    footer = [
      <Button key="rej" danger onClick={() => setRejecting(true)}>Rechazar</Button>,
      <Button
        key="acc"
        type="primary"
        onClick={async () => {
          const v = await validated(topicForm);
          if (!v) return;
          await run(() => requestsApi.acceptTopic(detail._id, v), `Tema "${v.name}" creado`);
        }}
      >
        Aceptar y crear tema
      </Button>,
    ];

  return (
    <div className="container page">
      <PageHead title="Solicitudes" subtitle="Denuncias de usuarios y pedidos de temas nuevos." />
      <div className="toolbar">
        <Input.Search className="grow" placeholder="Buscar por usuario, tema o texto" allowClear onSearch={setSearch} style={{ maxWidth: 380 }} />
        <Checkbox.Group options={FILTERS} value={filters} onChange={(v) => setFilters(v as string[])} />
        <Select value={sort} onChange={setSort} style={{ width: 150 }} options={[{ value: 'newest', label: 'Más nuevas' }, { value: 'oldest', label: 'Más antiguas' }]} />
      </div>
      <Table<AdminRequest>
        rowKey="_id"
        loading={loading}
        dataSource={items}
        scroll={{ x: 760 }}
        pagination={{ pageSize: 10, showSizeChanger: false }}
        columns={[
          { title: 'ID', dataIndex: '_id', width: 110, render: (id: string) => <Tooltip title={id}><code>…{id.slice(-6)}</code></Tooltip> },
          { title: 'Tipo de solicitud', dataIndex: 'type', render: (t: 'report' | 'topic') => <Tag color={t === 'report' ? 'red' : 'purple'}>{TYPE_LABEL[t]}</Tag> },
          { title: 'Solicitante', dataIndex: 'requesterName' },
          { title: 'Detalle', render: (_, r) => (r.type === 'report' ? `Denuncia a ${r.reportedUserName}` : `Tema: ${r.topicName}`) },
          { title: 'Estado', dataIndex: 'status', render: (s: AdminRequest['status']) => <Tag color={statusColors[s]}>{STATUS_LABEL[s]}</Tag> },
          { title: 'Fecha', dataIndex: 'createdAt', render: fmtDateTime },
          { title: 'Acciones', fixed: 'right', render: (_, r) => <Button icon={<EyeOutlined />} onClick={() => setViewId(r._id)}>Ver solicitud</Button> },
        ]}
      />

      <Modal open={!!viewId} title={detail ? TYPE_LABEL[detail.type] : 'Solicitud'} onCancel={() => setViewId(null)} footer={footer} width={640} destroyOnHidden>
        {!detail ? (
          <Spin />
        ) : detail.type === 'report' ? (
          <>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="Usuario denunciado">{detail.reportedUserName}{!reported && <Tag style={{ marginLeft: 8 }}>eliminado</Tag>}</Descriptions.Item>
              <Descriptions.Item label="Usuario denunciante">{requester ? fullName(requester) : detail.requesterName}</Descriptions.Item>
              <Descriptions.Item label="Estado"><Tag color={statusColors[detail.status]}>{STATUS_LABEL[detail.status]}</Tag></Descriptions.Item>
              <Descriptions.Item label="Fecha">{fmtDateTime(detail.createdAt)}</Descriptions.Item>
            </Descriptions>
            <h3 style={{ fontSize: 16, margin: '18px 0 6px' }}>Motivo</h3>
            <p style={{ whiteSpace: 'pre-line', background: 'var(--c-paper)', padding: 12, borderRadius: 8, margin: 0 }}>{detail.message}</p>
            <Space style={{ marginTop: 16 }} wrap>
              <Button disabled={!requester} onClick={() => navigate(`/perfil/${requester!._id}`)}>Ver perfil del denunciante</Button>
              <Button disabled={!reported} onClick={() => navigate(`/perfil/${reported!._id}`)}>Ver perfil del denunciado</Button>
            </Space>
          </>
        ) : (
          <>
            <p className="muted" style={{ marginTop: 0 }}>
              Pedido por {detail.requesterName} el {fmtDateTime(detail.createdAt)} · <Tag color={statusColors[detail.status]}>{STATUS_LABEL[detail.status]}</Tag>
            </p>
            {pending ? (
              <Form form={topicForm} layout="vertical">
                <Form.Item name="name" label="Nombre del tema propuesto" rules={[{ required: true, whitespace: true, message: 'Ingresá el nombre' }]} extra="Podés corregirlo antes de aceptarlo.">
                  <Input maxLength={80} />
                </Form.Item>
                <Form.Item name="description" label="Ámbito de uso / descripción">
                  <Input.TextArea rows={3} maxLength={500} showCount />
                </Form.Item>
              </Form>
            ) : (
              <Descriptions column={1} bordered size="small">
                <Descriptions.Item label="Tema propuesto">{detail.topicName}</Descriptions.Item>
                <Descriptions.Item label="Ámbito de uso">{detail.topicDescription}</Descriptions.Item>
                {detail.rejectionReason && <Descriptions.Item label="Motivo del rechazo">{detail.rejectionReason}</Descriptions.Item>}
              </Descriptions>
            )}
          </>
        )}
      </Modal>

      {/* Rechazar un pedido de tema: el motivo es obligatorio y le llega al mentor como notificación */}
      <Modal
        open={rejecting}
        title={`Rechazar el tema "${detail?.topicName ?? ''}"`}
        okText="Rechazar pedido"
        okButtonProps={{ danger: true }}
        cancelText="Cancelar"
        onCancel={() => setRejecting(false)}
        onOk={async () => {
          const v = await validated(rejectForm);
          if (!v) return;
          await run(() => requestsApi.reject(detail!._id, v.reason), 'Pedido rechazado. Se le avisó al mentor.');
          setRejecting(false);
        }}
        zIndex={1100} // se abre encima de la ventana del pedido
        destroyOnHidden
      >
        <p className="muted" style={{ marginTop: 0 }}>El mentor va a recibir este motivo en sus notificaciones.</p>
        <Form form={rejectForm} name="rejectTopic" layout="vertical" preserve={false}>
          <Form.Item name="reason" label="Motivo del rechazo" rules={[{ required: true, whitespace: true, min: 5, message: 'Escribí el motivo (mínimo 5 caracteres)' }]}>
            <Input.TextArea rows={4} maxLength={500} showCount placeholder="Por ejemplo: ya existe un tema parecido, usá Diseño UX/UI" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
