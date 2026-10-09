import { useState } from 'react';
import { App, DatePicker, Form, Modal, Radio } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { unavailabilityApi } from '../../api';
import { errorMessage } from '../../api/client';
import { env } from '../../config/env';

type Mode = 'single' | 'range';

/** Indicar período fuera de servicio: un turno puntual o un rango desde/hasta */
export default function OutOfServiceModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const [mode, setMode] = useState<Mode>('single');

  const submit = async () => {
    const v = await form.validateFields();
    try {
      if (mode === 'single') await unavailabilityApi.create({ date: (v.date as Dayjs).toISOString() });
      else await unavailabilityApi.create({ from: (v.range[0] as Dayjs).toISOString(), to: (v.range[1] as Dayjs).toISOString() });
      message.success('Período marcado como fuera de servicio');
      form.resetFields();
      onDone();
    } catch (e) {
      message.error(errorMessage(e));
    }
  };

  const past = (d: Dayjs) => d.isBefore(dayjs().startOf('day'));

  return (
    <Modal open={open} title="Indicar período fuera de servicio" okText="Guardar" cancelText="Cancelar" onOk={submit} onCancel={onClose} destroyOnHidden>
      <p className="muted" style={{ marginTop: 0 }}>Mientras estés fuera de servicio los alumnos no van a poder pedir sesiones en ese horario.</p>
      <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)} style={{ marginBottom: 16 }}>
        <Radio value="single">Un turno (fecha y hora)</Radio>
        <Radio value="range">Desde / hasta</Radio>
      </Radio.Group>
      <Form form={form} name="outOfService" layout="vertical" preserve={false}>
        {mode === 'single' ? (
          <Form.Item name="date" label={`Fecha y hora (bloquea ${env.sessionDurationMin} min)`} rules={[{ required: true, message: 'Elegí fecha y hora' }]}>
            <DatePicker showTime={{ format: 'HH:mm', minuteStep: 30 }} format="DD/MM/YYYY HH:mm" style={{ width: '100%' }} disabledDate={past} />
          </Form.Item>
        ) : (
          <Form.Item name="range" label="Desde y hasta" rules={[{ required: true, message: 'Elegí el período' }]}>
            <DatePicker.RangePicker showTime={{ format: 'HH:mm', minuteStep: 30 }} format="DD/MM/YYYY HH:mm" style={{ width: '100%' }} disabledDate={past} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
