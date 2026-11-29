import { useCallback, useEffect, useState } from 'react';
import { DatePicker, Radio, Spin, Alert } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { sessionsApi } from '../api';
import { errorMessage } from '../api/client';
import { fmtTime } from '../utils/format';
import type { DayAvailability } from '../types';

interface Props {
  mentorshipId: string;
  studentId?: string; // solo cuando el mentor programa una sesión extra
  value?: string;
  onChange?: (iso?: string) => void;
}

const LEVEL_TEXT: Record<DayAvailability['level'], string> = {
  ok: 'Hay horarios disponibles',
  few: 'Quedan pocos horarios',
  none: 'Sin horarios disponibles',
};

/**
 * Selector de fecha y hora.
 * 1. El calendario ya marca cada día: con lugar (punto verde), pocos horarios (punto naranja)
 *    o sin horarios (deshabilitado), así no hay que entrar día por día para averiguarlo.
 * 2. Al elegir un día se muestran solo los horarios en los que ni el mentor ni el alumno
 *    tienen algo programado.
 */
export default function SlotPicker({ mentorshipId, studentId, value, onChange }: Props) {
  const [day, setDay] = useState<Dayjs | null>(null);
  const [slots, setSlots] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Disponibilidad por día ("YYYY-MM-DD"), se va completando a medida que se recorren los meses
  const [availability, setAvailability] = useState<Record<string, DayAvailability>>({});
  const [loadingMonths, setLoadingMonths] = useState<Set<string>>(new Set());
  const [loadedMonths, setLoadedMonths] = useState<Set<string>>(new Set());

  const loadMonth = useCallback(
    (d: Dayjs) => {
      const month = d.format('YYYY-MM');
      if (loadedMonths.has(month) || loadingMonths.has(month)) return;
      setLoadingMonths((s) => new Set(s).add(month));
      sessionsApi
        .monthSlots({ mentorshipId, studentId, month })
        .then((r) => {
          setAvailability((a) => ({ ...a, ...r }));
          setLoadedMonths((s) => new Set(s).add(month));
        })
        .catch(() => undefined) // si falla, el calendario funciona igual que antes (sin marcas)
        .finally(() =>
          setLoadingMonths((s) => {
            const n = new Set(s);
            n.delete(month);
            return n;
          }),
        );
    },
    [mentorshipId, studentId, loadedMonths, loadingMonths],
  );

  // Mes actual apenas se abre la ventana
  useEffect(() => {
    loadMonth(dayjs());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar o al cambiar de mentoría/alumno
  }, [mentorshipId, studentId]);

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

  const infoOf = (d: Dayjs) => availability[d.format('YYYY-MM-DD')];

  return (
    <div>
      <DatePicker
        style={{ width: '100%' }}
        format="dddd DD/MM/YYYY"
        placeholder="Elegí un día"
        value={day}
        onChange={setDay}
        onOpenChange={(open) => open && loadMonth(day ?? dayjs())}
        onPanelChange={(d) => loadMonth(d)}
        disabledDate={(d) => d.isBefore(dayjs().startOf('day')) || d.isAfter(dayjs().add(6, 'month')) || infoOf(d)?.level === 'none'}
        cellRender={(current, info) => {
          if (info.type !== 'date') return info.originNode;
          const d = current as Dayjs;
          const a = infoOf(d);
          const level = a && !d.isBefore(dayjs().startOf('day')) ? a.level : undefined;
          return (
            <div className={`ant-picker-cell-inner slot-day ${level ? `slot-day--${level}` : ''}`} title={level ? `${LEVEL_TEXT[level]}${level !== 'none' ? ` (${a.free})` : ''}` : undefined}>
              {d.date()}
            </div>
          );
        }}
        renderExtraFooter={() => (
          <div className="slot-legend">
            {loadingMonths.size > 0 ? (
              <span className="muted">Buscando horarios disponibles…</span>
            ) : (
              <>
                <span><i className="slot-legend__dot slot-legend__dot--ok" /> Disponible</span>
                <span><i className="slot-legend__dot slot-legend__dot--few" /> Pocos horarios</span>
                <span><i className="slot-legend__dot slot-legend__dot--none" /> Sin horarios</span>
              </>
            )}
          </div>
        )}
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
