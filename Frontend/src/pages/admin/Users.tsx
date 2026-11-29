import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { App, Button, Checkbox, Col, DatePicker, Form, Input, Modal, Row, Select, Space, Table, Tag, Tooltip } from 'antd';
import { DeleteOutlined, EyeOutlined, UserAddOutlined } from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import { usersApi } from '../../api';
import { errorMessage } from '../../api/client';
import { useCurrentUser } from '../../store';
import PageHead from '../../components/PageHead';
import UserAvatar from '../../components/UserAvatar';
import { fmtBirth, fmtDate, fullName, roleLabel } from '../../utils/format';
import { birthDateRules } from '../../utils/rules';
import type { Role, User } from '../../types';
import { validated } from '../../utils/forms';

const ROLE_OPTIONS = [
  { value: 'mentor', label: 'Mentores' },
  { value: 'admin', label: 'Administradores' },
  { value: 'student', label: 'Alumnos' },
];

export default function Users() {
  const me = useCurrentUser()!;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { message, modal } = App.useApp();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roles, setRoles] = useState<Role[]>((params.get('roles')?.split(',').filter(Boolean) as Role[]) ?? []);
  const [sort, setSort] = useState('newest');
  const [creating, setCreating] = useState(false);
  const [deletingAdmin, setDeletingAdmin] = useState<User | null>(null);
  const [form] = Form.useForm();
  const [credForm] = Form.useForm();

  const load = useCallback(() => {
    setLoading(true);
    usersApi
      .list({ search, roles, sort })
      .then(setUsers)
      .catch((e) => message.error(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [search, roles, sort, message]);
  useEffect(load, [load]);

  const doDelete = async (u: User, credential?: string) => {
    try {
      await usersApi.remove(u._id, credential);
      message.success(`${fullName(u)} fue eliminado`);
      setDeletingAdmin(null);
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const askDelete = (u: User) => {
    if (u.role === 'admin') {
      credForm.resetFields();
      setDeletingAdmin(u);
      return;
    }
    modal.confirm({
      title: `¿Eliminar a ${fullName(u)}?`,
      content: 'Se cancelan sus sesiones futuras y se ocultan sus mentorías. Esta acción no se puede deshacer.',
      okText: 'Eliminar',
      okButtonProps: { danger: true },
      cancelText: 'Cancelar',
      onOk: () => doDelete(u),
    });
  };

  const createAdmin = async () => {
    const v = await validated(form);
    if (!v) return;
    try {
      await usersApi.createAdmin({ ...v, birthDate: (v.birthDate as Dayjs).format('YYYY-MM-DD') });
      message.success('Administrador creado');
      setCreating(false);
      form.resetFields();
      load();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <div className="container page">
      <PageHead
        title="Usuarios"
        actions={<Button type="primary" icon={<UserAddOutlined />} onClick={() => setCreating(true)}>Nuevo usuario administrador</Button>}
      />
      <div className="toolbar">
        <Input.Search className="grow" placeholder="Buscar por nombre o email" allowClear onSearch={setSearch} style={{ maxWidth: 380 }} />
        <Checkbox.Group options={ROLE_OPTIONS} value={roles} onChange={(v) => setRoles(v as Role[])} />
        <Select value={sort} onChange={setSort} style={{ width: 150 }} options={[{ value: 'newest', label: 'Más nuevos' }, { value: 'oldest', label: 'Más antiguos' }]} />
      </div>
      <Table<User>
        rowKey="_id"
        loading={loading}
        dataSource={users}
        scroll={{ x: 1000 }}
        pagination={{ pageSize: 10, showSizeChanger: false }}
        columns={[
          { title: 'ID', dataIndex: '_id', width: 120, render: (id: string) => <Tooltip title={id}><code>…{id.slice(-6)}</code></Tooltip> },
          {
            title: 'Nombre y apellido',
            render: (_, u) => (
              <Space>
                <UserAvatar user={u} size={30} />
                <span>{fullName(u)}</span>
              </Space>
            ),
          },
          {
            title: 'Tipo',
            dataIndex: 'role',
            width: 110,
            render: (role: Role) => <Tag color={role === 'admin' ? 'gold' : role === 'mentor' ? 'blue' : 'green'}>{roleLabel[role]}</Tag>,
          },
          { title: 'Fecha de inicio', dataIndex: 'createdAt', render: fmtDate },
          { title: 'Email', dataIndex: 'email' },
          { title: 'Fecha de nacimiento', dataIndex: 'birthDate', render: fmtBirth },
          {
            title: 'Acciones',
            fixed: 'right',
            render: (_, u) => (
              <Space>
                <Tooltip title="Ver perfil"><Button icon={<EyeOutlined />} onClick={() => navigate(`/perfil/${u._id}`)} aria-label="Ver perfil" /></Tooltip>
                <Tooltip title={u._id === me._id ? 'No podés eliminarte a vos mismo' : 'Eliminar usuario'}>
                  <Button danger icon={<DeleteOutlined />} disabled={u._id === me._id} onClick={() => askDelete(u)} aria-label="Eliminar usuario" />
                </Tooltip>
              </Space>
            ),
          },
        ]}
      />

      <Modal open={creating} title="Crear usuario administrador" okText="Crear administrador" cancelText="Cancelar" onOk={createAdmin} onCancel={() => setCreating(false)} forceRender width={640}>
        <Form form={form} name="createAdmin" layout="vertical">
          <Row gutter={16}>
            <Col xs={24} sm={12}><Form.Item name="firstName" label="Nombre" rules={[{ required: true, whitespace: true, message: 'Obligatorio' }]}><Input /></Form.Item></Col>
            <Col xs={24} sm={12}><Form.Item name="lastName" label="Apellido" rules={[{ required: true, whitespace: true, message: 'Obligatorio' }]}><Input /></Form.Item></Col>
          </Row>
          <Form.Item name="credential" label="Credencial (del nuevo usuario)" rules={[{ required: true, min: 4, message: 'Mínimo 4 caracteres' }]} extra="Solo la verá el nuevo administrador. Se pide para eliminarlo.">
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Email inválido' }]}><Input /></Form.Item>
          <Row gutter={16}>
            <Col xs={24} sm={12}><Form.Item name="password" label="Contraseña" rules={[{ required: true, min: 6, message: 'Mínimo 6 caracteres' }]}><Input.Password autoComplete="new-password" /></Form.Item></Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="confirmPassword"
                label="Confirmar contraseña"
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Repetí la contraseña' },
                  ({ getFieldValue }) => ({ validator: (_, v) => (!v || v === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error('No coinciden'))) }),
                ]}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="birthDate" label="Fecha de nacimiento" rules={birthDateRules}><DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} /></Form.Item>
        </Form>
      </Modal>

      <Modal
        open={!!deletingAdmin}
        title={`Eliminar al administrador ${fullName(deletingAdmin ?? undefined)}`}
        okText="Eliminar"
        okButtonProps={{ danger: true }}
        cancelText="Cancelar"
        onCancel={() => setDeletingAdmin(null)}
        onOk={async () => {
          const vals = await validated(credForm);
          if (!vals) return;
          const { credential } = vals;
          await doDelete(deletingAdmin!, credential);
        }}
        forceRender
      >
        <p>Para eliminar a otro administrador tenés que ingresar su credencial.</p>
        <Form form={credForm} name="deleteAdmin" layout="vertical">
          <Form.Item name="credential" label="Credencial del administrador a eliminar" rules={[{ required: true, message: 'Ingresá la credencial' }]}>
            <Input.Password autoComplete="off" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
