import { App, Form, Input, Modal, Rate } from 'antd';
import { sessionsApi } from '../../api';
import { errorMessage } from '../../api/client';
import { fullName } from '../../utils/format';
import type { Session } from '../../types';
import { validated } from '../../utils/forms';

const LABELS = ['Mala', 'Regular', 'Buena', 'Muy buena', 'Excelente'];

export default function RateModal({ session, onClose, onDone }: { session: Session | null; onClose: () => void; onDone: () => void }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  const submit = async () => {
    const values = await validated(form);
    if (!values) return;
    try {
      await sessionsApi.review(session!._id, values);
      message.success('¡Gracias! Tu calificación ya es visible en el perfil del mentor.');
      onDone();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <Modal open={!!session} title="Calificar mentoría" okText="Enviar calificación" cancelText="Cancelar" onOk={submit} onCancel={onClose} destroyOnHidden>
      {session && (
        <>
          <h3 style={{ fontSize: 18 }}>{session.mentorship?.title ?? 'Mentoría eliminada'}</h3>
          <p className="muted" style={{ marginTop: 4 }}>con {fullName(session.mentor)}</p>
        </>
      )}
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item name="rating" label="Calificación" rules={[{ required: true, message: 'Elegí de 1 a 5 estrellas' }]}>
          <Rate tooltips={LABELS} />
        </Form.Item>
        <Form.Item name="comment" label="Comentario (opcional)">
          <Input.TextArea rows={3} maxLength={1000} showCount placeholder="¿Qué te pareció la sesión?" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
