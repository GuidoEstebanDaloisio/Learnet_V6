import { Button, Select, Space } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import type { ScheduleSlot } from '../types';
import { DAYS } from '../utils/format';

/** Opciones de hora cada 30 minutos */
const HOURS = Array.from({ length: 49 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, '0');
  const m = i % 2 ? '30' : '00';
  return `${h}:${m}`;
}).map((v) => ({ value: v === '24:00' ? '23:59' : v, label: v }));

interface Props {
  value?: ScheduleSlot[];
  onChange?: (v: ScheduleSlot[]) => void;
}

/** Editor del horario laboral del mentor: una fila por franja (día + desde + hasta) */
export default function ScheduleEditor({ value = [], onChange }: Props) {
  const update = (i: number, patch: Partial<ScheduleSlot>) => onChange?.(value.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  const add = () => {
    const used = new Set(value.map((v) => v.day));
    const day = [1, 2, 3, 4, 5, 6, 0].find((d) => !used.has(d)) ?? 1;
    onChange?.([...value, { day, from: '09:00', to: '18:00' }]);
  };

  return (
    <Space orientation="vertical" style={{ width: '100%' }}>
      {value.map((s, i) => (
        <Space key={i} wrap>
          <Select aria-label="Día" style={{ width: 130 }} value={s.day} onChange={(day) => update(i, { day })} options={DAYS.map((d, idx) => ({ value: idx, label: d }))} />
          <Select aria-label="Desde" style={{ width: 100 }} value={s.from} onChange={(from) => update(i, { from })} options={HOURS} />
          <span className="muted">a</span>
          <Select aria-label="Hasta" style={{ width: 100 }} value={s.to} onChange={(to) => update(i, { to })} options={HOURS} />
          <Button aria-label="Quitar franja" icon={<DeleteOutlined />} onClick={() => onChange?.(value.filter((_, idx) => idx !== i))} />
        </Space>
      ))}
      <Button icon={<PlusOutlined />} onClick={add}>Agregar franja horaria</Button>
    </Space>
  );
}

export const scheduleRule = {
  validator: (_: unknown, v?: ScheduleSlot[]) => {
    if (!v?.length) return Promise.reject(new Error('Agregá al menos una franja horaria'));
    if (v.some((s) => s.from >= s.to)) return Promise.reject(new Error('En cada franja, "desde" tiene que ser antes que "hasta"'));
    return Promise.resolve();
  },
};
