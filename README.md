# Learnet: Mentorías privadas

Plataforma web que conecta **alumnos** con **mentores** (profesores y profesionales) para sesiones privadas de una hora. Incluye un panel de **administración** para moderar usuarios, temas y denuncias.

## Stack

| Capa | Tecnología |
|---|---|
| Base de datos | **MongoDB** (Atlas) |
| Backend | **Node.js + Express** (ruteo) en **TypeScript** |
| Frontend | **React** (Vite) en **TypeScript** |
| Librerías de UI | **Ant Design** (tablas, formularios, calendario, modales) + **Material UI** (cards, avatares, chips, rating) |
| Framework extra 1 | **Mongoose**: modelado de datos, validaciones y relaciones (`populate`) |
| Framework extra 2 | **Redux Toolkit**: estado global del front (sesión/JWT, usuario logueado) |

Otras librerías: React Router, Axios, dayjs, JSON Web Token, bcryptjs, Multer (fotos de perfil), Winston (logs).

## Cómo correrlo

Requisitos: Node.js 20 o superior y una base en MongoDB Atlas.

### 1. Backend

```bash
cd Backend
npm install
copy .env.example .env   # (en Linux/Mac: cp .env.example .env)
# Editar .env: pegar en MONGODB_URI el connection string de Atlas y cambiar JWT_SECRET
npm run seed        # migración inicial (solo carga datos si la base está vacía)
npm run dev         # http://localhost:4000/api
```

`npm run seed:reset` borra la base y vuelve a cargar los datos de prueba.

> En Atlas: *Database → Connect → Drivers* para copiar el connection string, y en *Network Access* agregar tu IP (o `0.0.0.0/0` para desarrollo).

### 2. Frontend

```bash
cd Frontend
npm install
copy .env.example .env   # (en Linux/Mac: cp .env.example .env)
npm run dev         # http://localhost:5173
```

### Usuarios de prueba (contraseña: `Learnet123`)

| Rol | Email | Extra |
|---|---|---|
| Admin | admin@learnet.com | credencial `ADM-0001` |
| Admin | laura.admin@learnet.com | credencial `ADM-0002` |
| Mentor | martin@learnet.com, sofia@learnet.com, diego@learnet.com, valentina@learnet.com, … | |
| Alumno | ana@learnet.com, tomas@learnet.com, micaela@learnet.com, bruno@learnet.com, paula@learnet.com | |

## Cumplimiento de las pautas

| Pauta | Dónde está |
|---|---|
| JWT con localStorage | `Backend/src/middlewares/auth.ts` (firma y verificación) · `Frontend/src/api/client.ts` (guarda el token en localStorage y lo envía en `Authorization: Bearer`) |
| Mínimo 2 roles logueados | 3 roles: `admin`, `mentor`, `student` (`requireRole` en back, `ProtectedRoute` en front) |
| Migración inicial | `Backend/src/seed/seed.ts` (`npm run seed`) |
| Relaciones entre entidades | Mentoría → Mentor y Temas; Sesión → Mentoría, Mentor y Alumno; Reseña → Sesión/Mentor/Alumno; etc. (ver `Backend/src/models`) |
| Logueo de errores | Winston en `Backend/src/utils/logger.ts` → `Backend/logs/error.log` y `combined.log`. Los errores del front (ErrorBoundary, errores globales y de API) se envían a `POST /api/logs` |
| Variables de entorno front y back | `Backend/.env` y `Frontend/.env` (con sus `.env.example`) |
| Mínimo 5 páginas con ruteo | 14 rutas: Home, Login, Registro, Explorar, Perfil, Editar perfil, Mis mentorías, Solicitudes, Agenda, Historial, Dashboard, Usuarios, Temas, Solicitudes (admin). Ver `Frontend/src/App.tsx` |
| Mínimo 4 entidades | 8: User, Topic, Mentorship, Session, Review, Unavailability, AdminRequest, Notification |
| Diseño centralizado | `Frontend/src/theme/theme.ts`: colores, tipografías, radios y sombras que alimentan a Ant Design, a Material UI y a las variables CSS |

## Decisiones tomadas donde la especificación era ambigua

- Cada sesión dura **60 minutos** (configurable con `SESSION_DURATION_MIN` / `VITE_SESSION_DURATION_MIN`).
- Un alumno solo puede pedir horarios **dentro del horario laboral** del mentor, sin choques con otras sesiones (del mentor o del alumno) ni con períodos fuera de servicio. El calendario marca cada día (disponible, pocos horarios o sin horarios) y, al elegir uno, muestra únicamente los turnos libres.
- Una solicitud pendiente también reserva el turno, para evitar dos pedidos en el mismo horario. Al aceptar una, las otras pendientes que se superponen se rechazan solas.
- "Programar nueva sesión" (mentor) puede ser fuera del horario laboral, pero valida choques. Usa el mismo link de reunión.
- El link de la reunión **no se le envía al alumno** hasta que llega la hora de la sesión (no solo se bloquea el botón).
- "Finalizar sesión" se habilita cuando la sesión ya empezó. Solo las sesiones finalizadas se pueden calificar, una vez.
- La **credencial** del admin es un código que solo ve él mismo; se pide para eliminar a ese admin. Un admin no puede eliminarse a sí mismo.
- Eliminar una mentoría es un borrado lógico (el historial la sigue mostrando). No se puede eliminar si tiene sesiones programadas.
- Al eliminar un usuario se cancelan sus sesiones futuras y se ocultan sus mentorías.
- Los temas no se repiten aunque cambien mayúsculas o tildes ("Inglés" = "ingles").
- "Disponible" se cambia desde el propio perfil del mentor con un interruptor.
- **Notificaciones** (campana arriba a la derecha). Llegan al instante con Server-Sent Events: el navegador mantiene una conexión abierta (`/api/notifications/stream`, autenticada con un ticket de un solo uso) y además aparece un aviso emergente. Las pantallas de solicitudes, agenda, historial y dashboard se actualizan solas.
  - Mentor: pedido de tema aprobado o rechazado (el admin tiene que escribir el motivo) y nueva solicitud de sesión.
  - Alumno: solicitud aceptada o rechazada (el mentor puede agregar un motivo), sesión extra programada y sesión finalizada (para calificarla).
  - Ambos: sesión cancelada porque se eliminó la cuenta de la otra persona.
  - Admin: nueva denuncia o nuevo pedido de tema (además, un contador en "Solicitudes" del menú).
- Zona horaria de la app: `America/Argentina/Buenos_Aires` (`APP_TIMEZONE`).

## Estructura

```
Backend/src
  config/       env y conexión a MongoDB
  models/       esquemas Mongoose (7 entidades)
  middlewares/  auth JWT + roles, subida de imágenes, manejo de errores
  services/     disponibilidad/choques de horario, ratings, validaciones
  controllers/  lógica de cada recurso
  routes/       todas las rutas de la API
  seed/         migración inicial
Frontend/src
  theme/        theme.ts (diseño centralizado)
  store/        Redux Toolkit (authSlice)
  api/          cliente Axios + servicios
  components/   layout, cards, modales, selector de horarios…
  pages/        páginas (y pages/admin)
```

## API (resumen)

| Método | Ruta | Acceso |
|---|---|---|
| POST | /api/auth/register · /api/auth/login | público |
| GET | /api/auth/me | logueado |
| GET | /api/mentors · /api/mentors/price-range · /api/topics | público |
| GET / PUT | /api/users/:id · /api/users/me (multipart con `avatar`) | logueado |
| GET / POST / DELETE | /api/users · /api/users/admin · /api/users/:id | admin |
| CRUD | /api/mentorships (mine, create, update, delete) | mentor |
| GET | /api/sessions/slots · /api/sessions/slots/month | mentor/alumno |
| POST | /api/sessions (solicitar) · /api/sessions/:id/review | alumno |
| GET / PATCH / POST | /api/sessions/requests · :id/accept · :id/reject · :id/link · :id/finish · :id/extra | mentor |
| GET | /api/sessions/history · /api/sessions/agenda | mentor/alumno |
| POST / DELETE | /api/unavailability | mentor |
| POST | /api/requests/report (logueado) · /api/requests/topic (mentor) | |
| GET / PATCH / POST | /api/requests · :id · :id/complete · :id/reject · :id/accept-topic · :id/delete-reported | admin |
| GET | /api/admin/dashboard | admin |
| GET / PATCH / POST | /api/notifications · :id/read · read-all · stream-ticket | logueado |
| GET | /api/notifications/stream?ticket=… (Server-Sent Events) | con ticket |
| POST | /api/logs | errores del frontend |
