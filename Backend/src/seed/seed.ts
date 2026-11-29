/**
 * Migración inicial de datos.
 *   npm run seed           -> carga los datos solo si la base está vacía
 *   npm run seed -- --reset -> BORRA todo y vuelve a cargar
 */
import mongoose, { Types } from 'mongoose';
import { env } from '../config/env';
import { Notification, SessionStatus, User, Topic, Mentorship, Session, Review, Unavailability, AdminRequest } from '../models';
import { refreshMentorRating } from '../services/ratings';
import { logger } from '../utils/logger';

const PASSWORD = 'Learnet123';
const H = env.sessionDurationMin * 60 * 1000;

/** Fecha relativa a hoy, a una hora local dada */
function at(daysFromToday: number, hour: number) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  if (d.getDay() === 0) d.setDate(d.getDate() + (daysFromToday >= 0 ? 1 : -2)); // evita domingos
  d.setHours(hour, 0, 0, 0);
  return d;
}
const weekdays = (from: string, to: string, days = [1, 2, 3, 4, 5]) => days.map((day) => ({ day, from, to }));

const TOPICS: [string, string][] = [
  ['Programación', 'Lógica, algoritmos y buenas prácticas en distintos lenguajes'],
  ['JavaScript', 'Lenguaje para la web: fundamentos, asincronismo, ES6+'],
  ['React', 'Desarrollo de interfaces con React y su ecosistema'],
  ['Node.js', 'Backend con Node, Express y APIs REST'],
  ['Bases de datos', 'Modelado, SQL y NoSQL (MongoDB)'],
  ['Matemática', 'Álgebra, análisis matemático y estadística'],
  ['Física', 'Mecánica, electromagnetismo y física universitaria'],
  ['Inglés', 'Conversación, gramática y preparación de exámenes internacionales'],
  ['Diseño UX/UI', 'Investigación de usuarios, prototipado y diseño de interfaces'],
  ['Marketing digital', 'SEO, campañas pagas, redes sociales y growth'],
  ['Data Science', 'Análisis de datos, Python, pandas y machine learning'],
  ['Carrera profesional', 'CV, entrevistas, LinkedIn y desarrollo de carrera'],
  ['Emprendimiento', 'Validación de ideas, modelo de negocio y finanzas para startups'],
  ['Contabilidad', 'Contabilidad básica, impuestos y finanzas personales'],
];

async function run() {
  await mongoose.connect(env.mongoUri);
  const reset = process.argv.includes('--reset');

  if (!reset && (await User.estimatedDocumentCount()) > 0) {
    logger.info('La base ya tiene datos. Usá "npm run seed -- --reset" para reiniciarla.');
    return;
  }
  if (reset) {
    await mongoose.connection.dropDatabase();
    logger.info('Base de datos limpiada');
  }
  await Promise.all([User.syncIndexes(), Topic.syncIndexes(), Review.syncIndexes()]);

  // ---------- Temas ----------
  const topicDocs = await Topic.create(TOPICS.map(([name, description]) => ({ name, description })));
  const T = Object.fromEntries(topicDocs.map((t) => [t.name, t._id])) as Record<string, Types.ObjectId>;

  // ---------- Usuarios ----------
  const base = { password: PASSWORD };
  const [admin] = await User.create([
    { ...base, role: 'admin' as const, firstName: 'Guido', lastName: 'Admin', email: 'admin@learnet.com', birthDate: new Date('1990-05-10'), credential: 'ADM-0001' },
    { ...base, role: 'admin' as const, firstName: 'Laura', lastName: 'Méndez', email: 'laura.admin@learnet.com', birthDate: new Date('1988-11-02'), credential: 'ADM-0002' },
  ]);

  const mentorData = [
    { firstName: 'Martín', lastName: 'Gómez', email: 'martin@learnet.com', price: 12000, experience: '10 años como desarrollador full stack. Tech Lead en una fintech. Docente universitario de Programación.', about: 'Me encanta ayudar a quienes están empezando a programar a destrabarse y ganar confianza.', schedule: weekdays('18:00', '22:00') },
    { firstName: 'Sofía', lastName: 'Ramírez', email: 'sofia@learnet.com', price: 15000, experience: 'Senior Frontend Engineer. 7 años trabajando con React en empresas de producto.', about: 'Te ayudo a preparar entrevistas técnicas y a llevar tus proyectos de React al siguiente nivel.', schedule: [...weekdays('09:00', '13:00', [1, 3, 5]), { day: 6, from: '10:00', to: '14:00' }] },
    { firstName: 'Diego', lastName: 'Fernández', email: 'diego@learnet.com', price: 8000, experience: 'Licenciado en Matemática (UBA). 12 años dando clases en secundario y CBC.', about: 'Explico de forma simple y con muchos ejercicios. Preparo para parciales y finales.', schedule: weekdays('14:00', '20:00') },
    { firstName: 'Valentina', lastName: 'López', email: 'valentina@learnet.com', price: 9500, experience: 'Profesora de inglés con certificación CELTA. Ex examinadora de Cambridge.', about: 'Clases dinámicas enfocadas en conversación y en aprobar el FCE / CAE / TOEFL.', schedule: weekdays('08:00', '12:00', [1, 2, 3, 4, 5, 6]) },
    { firstName: 'Lucas', lastName: 'Pereyra', email: 'lucas@learnet.com', price: 20000, experience: 'Product Designer en una empresa unicornio. 8 años en UX/UI.', about: 'Mentorías para armar tu portfolio y conseguir tu primer trabajo como diseñador.', schedule: weekdays('19:00', '22:00', [2, 4]) },
    { firstName: 'Camila', lastName: 'Torres', email: 'camila@learnet.com', price: 18000, experience: 'Data Scientist. Magíster en Ciencia de Datos (ITBA). Trabajo con Python y ML a diario.', about: 'Te acompaño desde los fundamentos de Python hasta tu primer modelo en producción.', schedule: weekdays('17:00', '21:00') },
    { firstName: 'Federico', lastName: 'Sosa', email: 'federico@learnet.com', price: 25000, experience: 'Fundador de 2 startups. Mentor en aceleradoras. 15 años en marketing y negocios.', about: 'Si tenés una idea y no sabés por dónde empezar, hablemos.', schedule: weekdays('10:00', '13:00', [1, 3]) },
    { firstName: 'Julieta', lastName: 'Castro', email: 'julieta@learnet.com', price: 7000, experience: 'Contadora pública (UNLP). Docente de Contabilidad en institutos terciarios.', about: 'Hago fácil lo que parece difícil: asientos, balances e impuestos.', schedule: weekdays('15:00', '19:00'), available: false },
  ];
  const mentors = await User.create(mentorData.map((m) => ({ ...base, role: 'mentor' as const, birthDate: new Date('1987-03-15'), ...m })));
  const M = Object.fromEntries(mentors.map((m) => [m.firstName, m])) as Record<string, (typeof mentors)[number]>;

  const students = await User.create(
    [
      ['Ana', 'Martínez', 'ana@learnet.com', '2002-08-21'],
      ['Tomás', 'Silva', 'tomas@learnet.com', '2000-01-30'],
      ['Micaela', 'Rojas', 'micaela@learnet.com', '2004-04-12'],
      ['Bruno', 'Acosta', 'bruno@learnet.com', '1998-12-05'],
      ['Paula', 'Benítez', 'paula@learnet.com', '2001-06-18'],
    ].map(([firstName, lastName, email, birth]) => ({ ...base, role: 'student' as const, firstName, lastName, email, birthDate: new Date(birth) })),
  );
  const [ana, tomas, micaela, bruno, paula] = students;

  // ---------- Mentorías ----------
  const ms = await Mentorship.create([
    { mentor: M.Martín._id, title: 'Primeros pasos en programación', description: 'Fundamentos de lógica y programación con JavaScript desde cero.', topics: [T['Programación'], T['JavaScript']] },
    { mentor: M.Martín._id, title: 'APIs REST con Node y Express', description: 'Construí un backend profesional con autenticación JWT y MongoDB.', topics: [T['Node.js'], T['Bases de datos']] },
    { mentor: M.Sofía._id, title: 'React de cero a avanzado', description: 'Hooks, manejo de estado, ruteo y buenas prácticas.', topics: [T['React'], T['JavaScript']] },
    { mentor: M.Sofía._id, title: 'Preparación de entrevistas frontend', description: 'Simulacros de entrevistas técnicas y revisión de CV.', topics: [T['Carrera profesional'], T['React']] },
    { mentor: M.Diego._id, title: 'Análisis Matemático I', description: 'Límites, derivadas e integrales con práctica de exámenes.', topics: [T['Matemática']] },
    { mentor: M.Diego._id, title: 'Física I para ingeniería', description: 'Cinemática, dinámica y trabajo y energía.', topics: [T['Física'], T['Matemática']] },
    { mentor: M.Valentina._id, title: 'Conversación en inglés', description: 'Ganá fluidez hablando de temas cotidianos y laborales.', topics: [T['Inglés']] },
    { mentor: M.Valentina._id, title: 'Preparación FCE / CAE', description: 'Estrategias y práctica para cada parte del examen.', topics: [T['Inglés']] },
    { mentor: M.Lucas._id, title: 'Portfolio UX/UI', description: 'Armado y revisión de casos de estudio para tu portfolio.', topics: [T['Diseño UX/UI'], T['Carrera profesional']] },
    { mentor: M.Camila._id, title: 'Python para análisis de datos', description: 'pandas, visualización y limpieza de datos con casos reales.', topics: [T['Data Science'], T['Programación']] },
    { mentor: M.Federico._id, title: 'Validá tu idea de negocio', description: 'Lean canvas, entrevistas a clientes y primeros pasos.', topics: [T['Emprendimiento'], T['Marketing digital']] },
    { mentor: M.Julieta._id, title: 'Contabilidad básica', description: 'Asientos contables, libro diario y balance.', topics: [T['Contabilidad']] },
  ]);

  // ---------- Sesiones ----------
  type S = { m: number; student: Types.ObjectId; date: Date; status: SessionStatus; link?: string; message?: string };
  const sessions: S[] = [
    // Finalizadas (pasado)
    { m: 0, student: ana._id, date: at(-20, 19), status: 'finished' },
    { m: 0, student: tomas._id, date: at(-15, 18), status: 'finished' },
    { m: 2, student: ana._id, date: at(-12, 10), status: 'finished' },
    { m: 4, student: micaela._id, date: at(-10, 15), status: 'finished' },
    { m: 4, student: bruno._id, date: at(-8, 16), status: 'finished' },
    { m: 6, student: paula._id, date: at(-6, 9), status: 'finished' },
    { m: 9, student: tomas._id, date: at(-5, 18), status: 'finished' },
    { m: 3, student: bruno._id, date: at(-4, 11), status: 'finished' },
    // Programadas (futuro)
    { m: 0, student: ana._id, date: at(2, 19), status: 'scheduled' },
    { m: 2, student: tomas._id, date: at(3, 10), status: 'scheduled' },
    { m: 4, student: micaela._id, date: at(4, 15), status: 'scheduled' },
    { m: 6, student: ana._id, date: at(5, 9), status: 'scheduled' },
    { m: 9, student: paula._id, date: at(6, 18), status: 'scheduled' },
    // Programada que ya empezó (para probar "Finalizar sesión")
    { m: 1, student: bruno._id, date: at(-1, 20), status: 'scheduled' },
    // Solicitudes pendientes
    { m: 1, student: tomas._id, date: at(7, 19), status: 'pending', message: 'Quiero armar mi primera API para un proyecto de la facultad.' },
    { m: 0, student: micaela._id, date: at(8, 18), status: 'pending', message: 'Nunca programé, ¿es para mí?' },
    { m: 3, student: paula._id, date: at(9, 10), status: 'pending' },
    { m: 5, student: ana._id, date: at(10, 14), status: 'pending', message: 'Rindo Física I en un mes.' },
  ];
  const sessionDocs = await Session.create(
    sessions.map((s) => ({
      mentorship: ms[s.m]._id,
      mentor: ms[s.m].mentor,
      student: s.student,
      date: s.date,
      endDate: new Date(s.date.getTime() + H),
      status: s.status,
      message: s.message ?? '',
      meetingLink: s.status === 'pending' ? '' : 'https://meet.google.com/abc-defg-hij',
    })),
  );

  // ---------- Reseñas ----------
  const reviews: [number, number, string][] = [
    [0, 5, 'Martín explica con una paciencia enorme. ¡Súper recomendable!'],
    [1, 4, 'Muy buena clase, me ordenó un montón las ideas.'],
    [2, 5, 'Sofía es una genia, resolvimos todas mis dudas de hooks.'],
    [3, 5, 'Aprobé el parcial gracias a Diego.'],
    [4, 4, 'Muy clara la explicación de integrales.'],
    [5, 5, 'Clase muy dinámica, me sentí cómoda hablando.'],
    [6, 4, 'Buenísimo el enfoque práctico con datasets reales.'],
  ];
  for (const [i, rating, comment] of reviews) {
    const s = sessionDocs[i];
    await Review.create({ session: s._id, mentorship: s.mentorship, mentor: s.mentor, student: s.student, rating, comment });
    s.reviewed = true;
    await s.save();
  }
  for (const m of mentors) await refreshMentorRating(m._id);

  // ---------- Fuera de servicio ----------
  const offDay = at(12, 0); // un día completo fuera de servicio
  await Unavailability.create([
    { mentor: M.Martín._id, from: offDay, to: new Date(offDay.getTime() + 24 * 3600 * 1000), allDay: true },
    { mentor: M.Sofía._id, from: at(1, 9), to: at(1, 13) },
  ]);

  // ---------- Solicitudes a administración ----------
  await AdminRequest.create([
    { type: 'report', requester: tomas._id, requesterName: 'Tomás Silva', reportedUser: bruno._id, reportedUserName: 'Bruno Acosta', message: 'Me envió mensajes ofensivos a través de la plataforma después de una sesión grupal.' },
    { type: 'report', requester: M.Diego._id, requesterName: 'Diego Fernández', reportedUser: paula._id, reportedUserName: 'Paula Benítez', message: 'Reservó tres sesiones y no se presentó a ninguna sin avisar.', status: 'completed', resolvedBy: admin._id, resolvedAt: new Date() },
    { type: 'topic', requester: M.Camila._id, requesterName: 'Camila Torres', topicName: 'Inteligencia Artificial', topicDescription: 'Redes neuronales, LLMs y aplicaciones prácticas de IA generativa.' },
    { type: 'topic', requester: M.Lucas._id, requesterName: 'Lucas Pereyra', topicName: 'Figma', topicDescription: 'Uso avanzado de Figma: componentes, variables y prototipos.' },
  ]);

  // ---------- Notificaciones de ejemplo ----------
  await Notification.create([
    { user: ana._id, type: 'session_accepted', title: 'Tu solicitud para "Primeros pasos en programación" fue aceptada', message: 'Martín Gómez confirmó la sesión. El link de la reunión se habilita en tu agenda a esa hora.', link: '/agenda' },
    { user: M.Martín._id, type: 'session_requested', title: 'Nueva solicitud para "Primeros pasos en programación"', message: 'Micaela Rojas pidió una sesión.', link: '/solicitudes' },
    { user: M.Martín._id, type: 'session_requested', title: 'Nueva solicitud para "APIs REST con Node y Express"', message: 'Tomás Silva pidió una sesión.', link: '/solicitudes', read: true },
  ]);

  logger.info('Migración inicial completada ✔');
  logger.info(`Usuarios de prueba (contraseña para todos: ${PASSWORD}):`);
  logger.info('  Admin:   admin@learnet.com (credencial ADM-0001) | laura.admin@learnet.com (ADM-0002)');
  logger.info('  Mentor:  martin@learnet.com, sofia@learnet.com, diego@learnet.com ...');
  logger.info('  Alumno:  ana@learnet.com, tomas@learnet.com, micaela@learnet.com ...');
}

run()
  .catch((err) => {
    logger.error(`Error en la migración: ${err.message}`, { stack: err.stack });
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
