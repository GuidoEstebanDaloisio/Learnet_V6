import { App, Form, Input, Modal } from 'antd';
import { useNavigate } from 'react-router-dom';
import { sessionsApi } from '../../api';
import { errorMessage } from '../../api/client';
import SlotPicker from '../SlotPicker';
import type { Mentorship } from '../../types';
import { env } from '../../config/env';
import { validated } from '../../utils/forms';

interface Props {
  mentorship: Mentorship | null;
  onClose: () => void;
}

export default function RequestSessionModal({ mentorship, onClose }: Props) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const navigate = useNavigate();

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    try {
      await sessionsApi.request({ mentorshipId: mentorship!._id, date: values.date, message: values.message });
      message.success('Solicitud enviada. Te avisamos en tu agenda cuando el mentor la acepte.');
      form.resetFields();
      onClose();
      navigate('/historial');
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <Modal
      open={!!mentorship}
      title={`Solicitud para "${mentorship?.title ?? ''}"`}
      okText="Enviar solicitud"
      cancelText="Cancelar"
      onOk={submit}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item
          name="date"
          label={`Fecha y hora (sesiones de ${env.sessionDurationMin} min)`}
          rules={[{ required: true, message: 'Elegí un día y un horario' }]}
        >
          {mentorship && <SlotPicker mentorshipId={mentorship._id} />}
        </Form.Item>
        <Form.Item name="message" label="Mensaje para el mentor (opcional)">
          <Input.TextArea rows={3} maxLength={1000} showCount placeholder="Contale qué necesitás trabajar" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
