import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, Col, DatePicker, Form, Input, InputNumber, Row } from 'antd';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import CoPresentOutlined from '@mui/icons-material/CoPresentOutlined';
import ArrowBack from '@mui/icons-material/ArrowBack';
import dayjs, { type Dayjs } from 'dayjs';
import { useAppDispatch, useAppSelector } from '../store';
import { clearError, register } from '../store/authSlice';
import ScheduleEditor, { scheduleRule } from '../components/ScheduleEditor';
import type { ScheduleSlot } from '../types';
import { birthDateRules } from '../utils/rules';

type Kind = 'student' | 'mentor';

const KINDS: { value: Kind; title: string; text: string; icon: ReactNode }[] = [
  { value: 'student', title: 'Alumno', text: 'Aprende: busca mentores y solicita sesiones.', icon: <SchoolOutlined fontSize="large" /> },
  { value: 'mentor', title: 'Mentor', text: 'Enseña: publica mentorías y recibe alumnos.', icon: <CoPresentOutlined fontSize="large" /> },
];

export default function Register() {
  const [params] = useSearchParams();
  // Desde el inicio se puede llegar con ?tipo=mentor o ?tipo=student y se salta la elección
  const initial = params.get('tipo');
  const [kind, setKind] = useState<Kind | null>(initial === 'mentor' || initial === 'student' ? initial : null);
  const [submitting, setSubmitting] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { error, user } = useAppSelector((s) => s.auth);

  useEffect(() => {
    dispatch(clearError());
  }, [dispatch]);
  useEffect(() => {
    if (user) navigate(user.role === 'mentor' ? '/mis-mentorias' : '/explorar', { replace: true });
  }, [user, navigate]);

  const onFinish = async (v: Record<string, unknown>) => {
    setSubmitting(true);
    await dispatch(register({ ...v, role: kind!, birthDate: (v.birthDate as Dayjs).format('YYYY-MM-DD') }));
    setSubmitting(false);
  };

  // Paso 1: elegir el tipo de cuenta
  if (!kind)
    return (
      <div className="auth">
        <Card className="auth__card auth__card--wide">
          <h1>Crear usuario</h1>
          <p className="muted" style={{ marginTop: 0 }}>Elegí qué tipo de cuenta querés crear.</p>
          <div className="role-picker">
            {KINDS.map((k) => (
              <button key={k.value} type="button" className="role-option" onClick={() => setKind(k.value)}>
                <span className="role-option__icon">{k.icon}</span>
                <span className="role-option__title">{k.title}</span>
                <span className="role-option__text">{k.text}</span>
              </button>
            ))}
          </div>
          <p style={{ marginTop: 24, textAlign: 'center' }}>
            ¿Ya tenés cuenta? <Link to="/login">Iniciá sesión</Link>
          </p>
        </Card>
      </div>
    );

  // Paso 2: formulario del tipo elegido
  const chosen = KINDS.find((k) => k.value === kind)!;
  return (
    <div className="auth">
      <Card className={`auth__card ${kind === 'mentor' ? 'auth__card--wide' : ''}`}>
        <Button type="link" icon={<ArrowBack fontSize="small" />} style={{ padding: 0, marginBottom: 8 }} onClick={() => setKind(null)}>
          Cambiar tipo de cuenta
        </Button>
        <h1>Crear cuenta de {chosen.title.toLowerCase()}</h1>
        <p className="muted" style={{ marginTop: 0 }}>{chosen.text}</p>
        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
        <Form
          layout="vertical"
          onFinish={onFinish}
          requiredMark="optional"
          initialValues={{ schedule: [{ day: 1, from: '09:00', to: '18:00' }] as ScheduleSlot[] }}
        >
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="firstName" label="Nombre" rules={[{ required: true, whitespace: true, message: 'Ingresá tu nombre' }]}>
                <Input autoComplete="given-name" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="lastName" label="Apellido" rules={[{ required: true, whitespace: true, message: 'Ingresá tu apellido' }]}>
                <Input autoComplete="family-name" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Ingresá un email válido' }]}>
            <Input autoComplete="email" />
          </Form.Item>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item name="password" label="Contraseña" rules={[{ required: true, min: 6, message: 'Mínimo 6 caracteres' }]}>
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="confirmPassword"
                label="Confirmar contraseña"
                dependencies={['password']}
                rules={[
                  { required: true, message: 'Repetí la contraseña' },
                  ({ getFieldValue }) => ({
                    validator: (_, v) => (!v || v === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error('Las contraseñas no coinciden'))),
                  }),
                ]}
              >
                <Input.Password autoComplete="new-password" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="birthDate" label="Fecha de nacimiento" rules={birthDateRules}>
            <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs())} />
          </Form.Item>

          {kind === 'mentor' && (
            <>
              <Form.Item name="experience" label="Experiencia" rules={[{ required: true, whitespace: true, message: 'Contá tu experiencia' }]}>
                <Input.TextArea rows={3} maxLength={2000} showCount placeholder="Formación, trabajos, años enseñando…" />
              </Form.Item>
              <Form.Item name="about" label="Sobre mí" rules={[{ required: true, whitespace: true, message: 'Escribí algo sobre vos' }]}>
                <Input.TextArea rows={3} maxLength={2000} showCount placeholder="Cómo son tus clases, qué te gusta enseñar…" />
              </Form.Item>
              <Form.Item name="price" label="Precio por mentoría (ARS)" rules={[{ required: true, message: 'Indicá un precio' }]}>
                <InputNumber min={0} step={500} style={{ width: '100%' }} prefix="$" />
              </Form.Item>
              <Form.Item name="schedule" label="Horario laboral" rules={[scheduleRule]}>
                <ScheduleEditor />
              </Form.Item>
            </>
          )}
          <Button type="primary" htmlType="submit" block size="large" loading={submitting}>
            Crear cuenta
          </Button>
        </Form>
        <p style={{ marginTop: 20, textAlign: 'center' }}>
          ¿Ya tenés cuenta? <Link to="/login">Iniciá sesión</Link>
        </p>
      </Card>
    </div>
  );
}
