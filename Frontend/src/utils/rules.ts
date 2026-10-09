import dayjs, { type Dayjs } from 'dayjs';

export const birthDateRules = [
  { required: true, message: 'Ingresá la fecha de nacimiento' },
  {
    validator: (_: unknown, v?: Dayjs) =>
      !v || dayjs().diff(v, 'year') >= 13 ? Promise.resolve() : Promise.reject(new Error('Tiene que tener al menos 13 años')),
  },
];
