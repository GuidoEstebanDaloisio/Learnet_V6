import { useEffect, useState } from 'react';
import { DatePicker, Radio, Spin, Alert } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { sessionsApi } from '../api';
import { errorMessage } from '../api/client';
import { fmtTime } from '../utils/format';

interface Props {
  mentorshipId: string;
  studentId?: string; // solo cuando el mentor programa una sesión extra
  value?: string;
  onChange?: (iso?: string) => void;
}

/**
 * Selector de fecha y hora: se elige un día y se muestran solo los horarios
 * en los que ni el mentor ni el alumno tienen algo programado.
 */
export default function SlotPicker({ mentorshipId, studentId, value, onChange }: Props) {
  const [day, setDay] = useState<Dayjs | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!day) return;
    setLoading(true);
    setError(null);
    if (value) onChange?.(undefined);
    sessionsApi
      .slots({ mentorshipId, studentId, day: day.format('YYYY-MM-DD') })
      .then(setSlots)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo recargar al cambiar el día
  }, [day, mentorshipId, studentId]);

  return (
    <div>
      <DatePicker
        style={{ width: '100%' }}
        format="dddd DD/MM/YYYY"
        placeholder="Elegí un día"
        value={day}
        onChange={setDay}
        disabledDate={(d) => d.isBefore(dayjs().startOf('day')) || d.isAfter(dayjs().add(6, 'month'))}
      />
      <div style={{ marginTop: 12, minHeight: 40 }}>
        {loading && <Spin />}
        {error && <Alert type="error" showIcon title={error} />}
        {!loading && !error && day && slots.length === 0 && (
          <Alert type="info" showIcon title="No hay horarios libres ese día. Probá con otra fecha." />
        )}
        {!loading && slots.length > 0 && (
          <Radio.Group value={value} onChange={(e) => onChange?.(e.target.value)} optionType="button" buttonStyle="solid">
            {slots.map((s) => (
              <Radio.Button key={s} value={s} style={{ marginBottom: 6 }}>
                {fmtTime(s)}
              </Radio.Button>
            ))}
          </Radio.Group>
        )}
      </div>
    </div>
  );
}
