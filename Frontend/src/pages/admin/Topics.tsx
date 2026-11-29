import { useCallback, useEffect, useState } from 'react';
import { App, Button, Form, Input, Modal, Popconfirm, Select, Space, Table, Tooltip } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { topicsApi } from '../../api';
import { errorMessage } from '../../api/client';
import PageHead from '../../components/PageHead';
import type { Topic } from '../../types';
import { validated } from '../../utils/forms';

const SORTS = [
  { value: 'newest', label: 'Más nuevos' },
  { value: 'oldest', label: 'Más antiguos' },
  { value: 'az', label: 'A → Z' },
  { value: 'za', label: 'Z → A' },
];

export default function Topics() {
  const { message } = App.useApp();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('az');
  const [editing, setEditing] = useState<Topic | 'new' | null>(null);
  const [form] = Form.useForm();

  const load = useCallback(() => {
    setLoading(true);
    topicsApi.list({ search, sort }).then(setTopics).catch((e) => message.error(errorMessage(e))).finally(() => setLoading(false));
  }, [search, sort, message]);
  useEffect(load, [load]);

  const open = (t: Topic | 'new') => {
    setEditing(t);
    form.setFieldsValue(t === 'new' ? { name: '', description: '' } : t);
  };

  const save = async () => {
    const v = await validated(form);
    if (!v) return;
    try {
      if (editing === 'new') await topicsApi.create(v);
      else if (editing) await topicsApi.update(editing._id, v);
      message.success(editing === 'new' ? 'Tema creado' : 'Tema actualizado');
      setEditing(null);
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const remove = async (t: Topic) => {
    try {
      await topicsApi.remove(t._id);
      message.success('Tema eliminado');
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <div className="container page">
      <PageHead title="Temas para mentorías" subtitle="Los mentores solo pueden usar temas de esta lista." actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>Nuevo tema</Button>} />
      <div className="toolbar">
        <Input.Search className="grow" placeholder="Buscar tema" allowClear onSearch={setSearch} style={{ maxWidth: 380 }} />
        <Select value={sort} onChange={setSort} style={{ width: 150 }} options={SORTS} />
      </div>
      <Table<Topic>
        rowKey="_id"
        loading={loading}
        dataSource={topics}
        pagination={{ pageSize: 12, showSizeChanger: false }}
        scroll={{ x: 640 }}
        columns={[
          { title: 'ID', dataIndex: '_id', width: 120, render: (id: string) => <Tooltip title={id}><code>…{id.slice(-6)}</code></Tooltip> },
          { title: 'Título', dataIndex: 'name', render: (n: string) => <strong>{n}</strong> },
          { title: 'Descripción', dataIndex: 'description' },
          {
            title: 'Acción',
            width: 130,
            render: (_, t) => (
              <Space>
                <Button icon={<EditOutlined />} onClick={() => open(t)} aria-label="Editar" />
                <Popconfirm title={`¿Eliminar "${t.name}"?`} description="Se quita de las mentorías que lo usan." okText="Eliminar" okButtonProps={{ danger: true }} cancelText="Cancelar" onConfirm={() => remove(t)}>
                  <Button danger icon={<DeleteOutlined />} aria-label="Eliminar" />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      <Modal open={!!editing} title={editing === 'new' ? 'Nuevo tema' : 'Editar tema'} okText="Guardar" cancelText="Cancelar" onOk={save} onCancel={() => setEditing(null)} forceRender>
        {editing === 'new' && <p className="muted" style={{ marginTop: 0 }}>Ingresá el nuevo tema para mentorías. No puede repetirse con uno existente.</p>}
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Nombre" rules={[{ required: true, whitespace: true, message: 'Ingresá el nombre' }]}><Input maxLength={80} /></Form.Item>
          <Form.Item name="description" label="Descripción"><Input.TextArea rows={3} maxLength={500} showCount /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
