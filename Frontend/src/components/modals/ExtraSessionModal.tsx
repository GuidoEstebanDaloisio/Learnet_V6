import { App, Form, Modal } from 'antd';
import { sessionsApi } from '../../api';
import { errorMessage } from '../../api/client';
import SlotPicker from '../SlotPicker';
import { fullName } from '../../utils/format';
import type { Session } from '../../types';
import { validated } from '../../utils/forms';

/** El mentor programa otra sesión de la misma mentoría con el mismo alumno */
export default function ExtraSessionModal({ base, onClose, onDone }: { base: Session | null; onClose: () => void; onDone: () => void }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();

  const submit = async () => {
    const vals = await validated(form);
    if (!vals) return;
    const { date } = vals;
    try {
      await sessionsApi.extra(base!._id, date);
      message.success('Nueva sesión programada');
      onDone();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  return (
    <Modal open={!!base} title="Programar nueva sesión" okText="Programar" cancelText="Cancelar" onOk={submit} onCancel={onClose} destroyOnHidden>
      {base && (
        <>
          <h3 style={{ fontSize: 18 }}>{base.mentorship?.title}</h3>
          <p className="muted" style={{ marginTop: 4 }}>con {fullName(base.student)} · se usa el mismo link de reunión</p>
        </>
      )}
      <Form form={form} name="extraSession" layout="vertical" preserve={false}>
        <Form.Item name="date" label="Fecha y hora" rules={[{ required: true, message: 'Elegí día y horario' }]} extra="Solo se muestran horarios en los que ni vos ni el alumno tienen algo programado.">
          {base?.mentorship && base.student && <SlotPicker mentorshipId={base.mentorship._id} studentId={base.student._id} />}
        </Form.Item>
      </Form>
    </Modal>
  );
}
