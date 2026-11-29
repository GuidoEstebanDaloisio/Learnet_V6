import { useState } from 'react';
import { App, DatePicker, Form, Modal, Radio } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { unavailabilityApi } from '../../api';
import { errorMessage } from '../../api/client';
import { validated } from '../../utils/forms';

type Mode = 'day' | 'range';

/**
 * Indicar período fuera de servicio:
 * - Día completo: se elige solo la fecha (de 00:00 a 23:59)
 * - Desde / hasta: fecha y hora de inicio y de fin (unas horas de un día o varios días)
 */
export default function OutOfServiceModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [form] = Form.useForm();
  const { message } = App.useApp();
  const [mode, setMode] = useState<Mode>('day');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const v = await validated(form);
    if (!v) return;
    setSaving(true);
    try {
      if (mode === 'day') await unavailabilityApi.create({ day: (v.day as Dayjs).format('YYYY-MM-DD') });
      else await unavailabilityApi.create({ from: (v.range[0] as Dayjs).toISOString(), to: (v.range[1] as Dayjs).toISOString() });
      message.success('Período marcado como fuera de servicio');
      form.resetFields();
      onDone();
    } catch (e) {
      message.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const past = (d: Dayjs) => d.isBefore(dayjs().startOf('day'));

  return (
    <Modal
      open={open}
      title="Indicar período fuera de servicio"
      okText="Guardar"
      cancelText="Cancelar"
      onOk={submit}
      onCancel={onClose}
      confirmLoading={saving}
      destroyOnHidden
    >
      <p className="muted" style={{ marginTop: 0 }}>Mientras estés fuera de servicio los alumnos no van a poder pedir sesiones en ese horario.</p>
      <Radio.Group value={mode} onChange={(e) => setMode(e.target.value)} style={{ marginBottom: 16 }}>
        <Radio value="day">Día completo</Radio>
        <Radio value="range">Desde / hasta</Radio>
      </Radio.Group>
      <Form form={form} name="outOfService" layout="vertical" preserve={false}>
        {mode === 'day' ? (
          <Form.Item name="day" label="Día" extra="Quedás fuera de servicio de 00:00 a 23:59." rules={[{ required: true, message: 'Elegí el día' }]}>
            <DatePicker format="dddd DD/MM/YYYY" style={{ width: '100%' }} disabledDate={past} placeholder="Elegí un día" />
          </Form.Item>
        ) : (
          <Form.Item
            name="range"
            label="Desde y hasta (fecha y hora)"
            extra="Para unas horas de un mismo día, elegí la misma fecha en las dos puntas."
            rules={[
              { required: true, message: 'Elegí el inicio y el fin' },
              {
                validator: (_, v?: [Dayjs, Dayjs]) => {
                  if (!v) return Promise.resolve();
                  if (!v[1].isAfter(v[0])) return Promise.reject(new Error('"Hasta" tiene que ser posterior a "Desde"'));
                  if (!v[1].isAfter(dayjs())) return Promise.reject(new Error('El período tiene que terminar en el futuro'));
                  return Promise.resolve();
                },
              },
            ]}
          >
            <DatePicker.RangePicker
              showTime={{ format: 'HH:mm', minuteStep: 30 }}
              format="DD/MM/YYYY HH:mm"
              style={{ width: '100%' }}
              disabledDate={past}
              placeholder={['Desde', 'Hasta']}
            />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
