import { App, Form, Input, Modal } from 'antd';
import { requestsApi } from '../../api';
import { errorMessage } from '../../api/client';
import { fullName } from '../../utils/format';
import type { User } from '../../types';
import { validated } from '../../utils/forms';

export default function ReportModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  const submit = async () => {
    const vals = await validated(form);
    if (!vals) return;
    const { reason } = vals;
    try {
      await requestsApi.report(user!._id, reason);
      message.success('Denuncia enviada. Un administrador la va a revisar.');
      onClose();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <Modal open={!!user} title={`Denunciar a ${fullName(user ?? undefined)}`} okText="Enviar denuncia" okButtonProps={{ danger: true }} cancelText="Cancelar" onOk={submit} onCancel={onClose} destroyOnHidden>
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item name="reason" label="Motivo de la denuncia" rules={[{ required: true, min: 10, message: 'Explicá el motivo (mínimo 10 caracteres)' }]}>
          <Input.TextArea rows={5} maxLength={2000} showCount placeholder="Describí qué pasó" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
