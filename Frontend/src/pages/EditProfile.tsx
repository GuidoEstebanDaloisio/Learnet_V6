import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { App, Button, Card, Col, DatePicker, Form, Input, InputNumber, Row, Space, Upload } from 'antd';
import { UploadOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { authApi, usersApi } from '../api';
import { errorMessage } from '../api/client';
import { useAppDispatch, useCurrentUser } from '../store';
import { setUser } from '../store/authSlice';
import UserAvatar from '../components/UserAvatar';
import PageHead from '../components/PageHead';
import ScheduleEditor, { scheduleRule } from '../components/ScheduleEditor';
import { birthDateRules } from '../utils/rules';
import { birthDay } from '../utils/format';

export default function EditProfile() {
  const user = useCurrentUser()!;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [saving, setSaving] = useState(false);

  // Se piden los datos frescos (incluye la credencial del admin, que no viaja en el login)
  useEffect(() => {
    authApi
      .me()
      .then((fresh) => form.setFieldsValue({ ...fresh, birthDate: birthDay(fresh.birthDate) }))
      .catch((e) => message.error(errorMessage(e)));
  }, [form, message]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const onFinish = async (v: Record<string, unknown>) => {
    const fd = new FormData();
    Object.entries(v).forEach(([k, val]) => {
      if (val === undefined || val === null) return;
      if (k === 'birthDate') fd.append(k, (val as dayjs.Dayjs).format('YYYY-MM-DD'));
      else if (k === 'schedule') fd.append(k, JSON.stringify(val));
      else fd.append(k, String(val));
    });
    if (file) fd.append('avatar', file);
    else if (removeAvatar) fd.append('removeAvatar', 'true');
    setSaving(true);
    try {
      const updated = await usersApi.updateMe(fd);
      dispatch(setUser(updated));
      message.success('Perfil actualizado');
      navigate(`/perfil/${user._id}`);
    } catch (e) {
      message.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const shownAvatar = removeAvatar ? { ...user, avatar: null } : user;

  return (
    <div className="container page" style={{ maxWidth: 820 }}>
      <PageHead title="Editar perfil" />
      <Card>
        <Space size={20} align="center" wrap style={{ marginBottom: 24 }}>
          {preview ? <img src={preview} alt="Nueva foto" style={{ width: 96, height: 96, borderRadius: '50%', objectFit: 'cover' }} /> : <UserAvatar user={shownAvatar} size={96} />}
          <Space orientation="vertical">
            <Upload
              accept="image/png,image/jpeg,image/webp,image/gif"
              showUploadList={false}
              beforeUpload={(f) => {
                if (f.size > 2 * 1024 * 1024) {
                  message.error('La imagen no puede superar los 2 MB');
                  return Upload.LIST_IGNORE;
                }
                setFile(f);
                setRemoveAvatar(false);
                setPreview(URL.createObjectURL(f));
                return false; // se sube junto con el formulario
              }}
            >
              <Button icon={<UploadOutlined />}>Cambiar foto de perfil</Button>
            </Upload>
            {(user.avatar || file) && (
              <Button type="text" danger icon={<DeleteOutlined />} onClick={() => { setFile(null); setPreview(null); setRemoveAvatar(true); }}>
                Usar la inicial en lugar de foto
              </Button>
            )}
          </Space>
        </Space>

        <Form form={form} layout="vertical" onFinish={onFinish} requiredMark="optional">
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="firstName" label="Nombre" rules={[{ required: true, whitespace: true, message: 'Ingresá tu nombre' }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="lastName" label="Apellido" rules={[{ required: true, whitespace: true, message: 'Ingresá tu apellido' }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="email" label="Mail" rules={[{ required: true, type: 'email', message: 'Ingresá un email válido' }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="birthDate" label="Fecha de nacimiento" rules={birthDateRules}>
                <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          {user.role === 'admin' && (
            <Form.Item name="credential" label="Credencial" extra="Solo vos podés verla. Se pide para eliminar tu usuario." rules={[{ required: true, min: 4, message: 'Mínimo 4 caracteres' }]}>
              <Input.Password visibilityToggle />
            </Form.Item>
          )}

          {user.role === 'mentor' && (
            <>
              <Form.Item name="schedule" label="Horario (días y horas)" rules={[scheduleRule]}>
                <ScheduleEditor />
              </Form.Item>
              <Form.Item name="price" label="Precio por mentoría (ARS)" rules={[{ required: true, message: 'Indicá un precio' }]}>
                <InputNumber min={0} step={500} prefix="$" style={{ width: '100%' }} />
              </Form.Item>
              <Form.Item name="experience" label="Experiencia" rules={[{ required: true, whitespace: true, message: 'Contá tu experiencia' }]}>
                <Input.TextArea rows={4} maxLength={2000} showCount />
              </Form.Item>
              <Form.Item name="about" label="Sobre mí" rules={[{ required: true, whitespace: true, message: 'Escribí algo sobre vos' }]}>
                <Input.TextArea rows={4} maxLength={2000} showCount />
              </Form.Item>
            </>
          )}
          <Space>
            <Button type="primary" htmlType="submit" loading={saving}>Guardar cambios</Button>
            <Button onClick={() => navigate(-1)}>Cancelar</Button>
          </Space>
        </Form>
      </Card>
    </div>
  );
}
