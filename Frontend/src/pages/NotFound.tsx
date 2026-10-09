import { useNavigate } from 'react-router-dom';
import { Button, Result } from 'antd';

export default function NotFound() {
  const navigate = useNavigate();
  return <Result status="404" title="Esta página no existe" subTitle="Revisá la dirección o volvé al inicio." extra={<Button type="primary" onClick={() => navigate('/')}>Ir al inicio</Button>} />;
}
