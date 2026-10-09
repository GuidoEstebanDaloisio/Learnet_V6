import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Form, Input } from 'antd';
import { useAppDispatch, useAppSelector } from '../store';
import { clearError, login } from '../store/authSlice';

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { error, user } = useAppSelector((s) => s.auth);
  const from = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    dispatch(clearError());
  }, [dispatch]);

  useEffect(() => {
    if (user) navigate(from ?? (user.role === 'admin' ? '/admin' : '/explorar'), { replace: true });
  }, [user, from, navigate]);

  const onFinish = (v: { email: string; password: string }) => dispatch(login(v));

  return (
    <div className="auth">
      <Card className="auth__card">
        <h1>Iniciar sesión</h1>
        <p className="muted" style={{ marginTop: 0 }}>{from ? 'Necesitás iniciar sesión para ver esa página.' : 'Entrá para ver perfiles, tu agenda y tus sesiones.'}</p>
        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}
        <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
          <Form.Item name="email" label="Usuario (email)" rules={[{ required: true, type: 'email', message: 'Ingresá tu email' }]}>
            <Input autoComplete="email" size="large" />
          </Form.Item>
          <Form.Item name="password" label="Contraseña" rules={[{ required: true, message: 'Ingresá tu contraseña' }]}>
            <Input.Password autoComplete="current-password" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block size="large">Iniciar sesión</Button>
        </Form>
        <p style={{ marginTop: 20, textAlign: 'center' }}>
          ¿No tenés cuenta? <Link to="/registro"><Button type="link" style={{ padding: 0 }}>Registrar</Button></Link>
        </p>
      </Card>
    </div>
  );
}
