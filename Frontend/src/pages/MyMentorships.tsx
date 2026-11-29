import { useCallback, useEffect, useState } from 'react';
import { App, Button, Card, Form, Input, Modal, Popconfirm, Select, Space, Skeleton } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { mentorshipsApi, topicsApi } from '../api';
import { errorMessage } from '../api/client';
import PageHead from '../components/PageHead';
import TopicChips from '../components/TopicChips';
import EmptyState from '../components/EmptyState';
import TopicRequestModal from '../components/modals/TopicRequestModal';
import { fmtDate } from '../utils/format';
import type { Mentorship, Topic } from '../types';
import { validated } from '../utils/forms';

export default function MyMentorships() {
  const { message } = App.useApp();
  const [items, setItems] = useState<Mentorship[] | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [editing, setEditing] = useState<Mentorship | 'new' | null>(null);
  const [topicRequest, setTopicRequest] = useState(false);
  const [form] = Form.useForm();

  const load = useCallback(() => {
    mentorshipsApi.mine({ search, sort }).then(setItems).catch((e) => message.error(errorMessage(e)));
  }, [search, sort, message]);
  useEffect(load, [load]);
  useEffect(() => {
    topicsApi.list({ sort: 'az' }).then(setTopics).catch(() => undefined);
  }, []);

  const openForm = (m: Mentorship | 'new') => {
    setEditing(m);
    form.setFieldsValue(m === 'new' ? { title: '', description: '', topics: [] } : { ...m, topics: m.topics.map((t) => t._id) });
  };

  const save = async () => {
    const v = await validated(form);
    if (!v) return;
    try {
      if (editing === 'new') await mentorshipsApi.create(v);
      else if (editing) await mentorshipsApi.update(editing._id, v);
      message.success(editing === 'new' ? 'Mentoría publicada' : 'Mentoría actualizada');
      setEditing(null);
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const remove = async (m: Mentorship) => {
    try {
      await mentorshipsApi.remove(m._id);
      message.success('Mentoría eliminada');
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <div className="container page">
      <PageHead
        title="Mis mentorías"
        subtitle="Lo que publiques acá aparece en tu perfil para que los alumnos lo soliciten."
        actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => openForm('new')}>Nueva mentoría</Button>}
      />
      <div className="toolbar">
        <Input.Search className="grow" placeholder="Buscar por título, descripción o tema" allowClear onSearch={setSearch} style={{ maxWidth: 420 }} />
        <Select value={sort} onChange={setSort} style={{ width: 170 }} options={[{ value: 'newest', label: 'Más nuevas' }, { value: 'oldest', label: 'Más antiguas' }]} />
      </div>

      {!items ? (
        <Skeleton active />
      ) : items.length === 0 ? (
        <EmptyState title={search ? 'Ninguna mentoría coincide con la búsqueda' : 'Todavía no publicaste mentorías'}>
          {!search && <Button type="primary" style={{ marginTop: 12 }} onClick={() => openForm('new')}>Publicar la primera</Button>}
        </EmptyState>
      ) : (
        <div className="session-list">
          {items.map((m) => (
            <Card key={m._id}>
              <div style={{ display: 'flex', gap: 16, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 320px' }}>
                  <h3 style={{ fontSize: 19 }}>{m.title}</h3>
                  <p style={{ margin: '6px 0 10px' }}>{m.description}</p>
                  <TopicChips topics={m.topics} />
                  <div className="muted" style={{ fontSize: 13, marginTop: 10 }}>Publicada el {fmtDate(m.createdAt)}</div>
                </div>
                <Space align="start">
                  <Button icon={<EditOutlined />} onClick={() => openForm(m)}>Editar</Button>
                  <Popconfirm
                    title="¿Eliminar esta mentoría?"
                    description="Las solicitudes pendientes se rechazan automáticamente."
                    okText="Eliminar"
                    okButtonProps={{ danger: true }}
                    cancelText="Cancelar"
                    onConfirm={() => remove(m)}
                  >
                    <Button danger icon={<DeleteOutlined />}>Eliminar</Button>
                  </Popconfirm>
                </Space>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={!!editing}
        title={editing === 'new' ? 'Nueva mentoría' : 'Editar mentoría'}
        okText={editing === 'new' ? 'Publicar' : 'Guardar cambios'}
        cancelText="Cancelar"
        onOk={save}
        onCancel={() => setEditing(null)}
        forceRender
      >
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="Título" rules={[{ required: true, whitespace: true, message: 'Ingresá un título' }]}>
            <Input maxLength={120} />
          </Form.Item>
          <Form.Item name="description" label="Descripción" rules={[{ required: true, whitespace: true, message: 'Describí la mentoría' }]}>
            <Input.TextArea rows={4} maxLength={2000} showCount />
          </Form.Item>
          <Form.Item
            name="topics"
            label="Temas"
            rules={[{ required: true, message: 'Elegí al menos un tema' }]}
            extra={
              <span>
                ¿No encontrás el tema?{' '}
                <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setTopicRequest(true)}>Solicitar nuevo tema</Button>
              </span>
            }
          >
            <Select mode="multiple" showSearch optionFilterProp="label" placeholder="Elegí uno o más temas" options={topics.map((t) => ({ value: t._id, label: t.name }))} />
          </Form.Item>
        </Form>
      </Modal>
      <TopicRequestModal open={topicRequest} onClose={() => setTopicRequest(false)} />
    </div>
  );
}
