import { App, Form, Input, Modal } from 'antd';
import { requestsApi } from '../../api';
import { errorMessage } from '../../api/client';
import { validated } from '../../utils/forms';

export default function TopicRequestModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  const submit = async () => {
    const v = await validated(form);
    if (!v) return;
    try {
      await requestsApi.topic(v.topicName, v.topicDescription);
      message.success('Pedido enviado. Cuando un administrador lo apruebe vas a poder usar el tema.');
      onClose();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <Modal open={open} title="Solicitar nuevo tema" okText="Enviar pedido" cancelText="Cancelar" onOk={submit} onCancel={onClose} destroyOnHidden>
      <Form form={form} layout="vertical" preserve={false}>
        <Form.Item name="topicName" label="Nombre del tema propuesto" rules={[{ required: true, message: 'Ingresá el nombre' }]}>
          <Input maxLength={80} />
        </Form.Item>
        <Form.Item name="topicDescription" label="Ámbito de uso / descripción" rules={[{ required: true, message: 'Contá para qué se usaría' }]}>
          <Input.TextArea rows={3} maxLength={500} showCount />
        </Form.Item>
      </Form>
    </Modal>
  );
}
