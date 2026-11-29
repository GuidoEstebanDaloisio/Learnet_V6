import { Router } from 'express';
import { optionalAuth, requireAuth, requireRole } from '../middlewares/auth';
import { avatarUpload } from '../middlewares/upload';
import * as auth from '../controllers/auth.controller';
import * as users from '../controllers/users.controller';
import * as mentors from '../controllers/mentors.controller';
import * as topics from '../controllers/topics.controller';
import * as mentorships from '../controllers/mentorships.controller';
import * as sessions from '../controllers/sessions.controller';
import * as unav from '../controllers/unavailability.controller';
import * as requests from '../controllers/requests.controller';
import * as admin from '../controllers/admin.controller';
import * as logs from '../controllers/logs.controller';
import * as notifications from '../controllers/notifications.controller';

const r = Router();
const admins = [requireAuth, requireRole('admin')];
const mentorsOnly = [requireAuth, requireRole('mentor')];
const studentsOnly = [requireAuth, requireRole('student')];
const members = [requireAuth, requireRole('mentor', 'student')];

// Auth
r.post('/auth/register', auth.register);
r.post('/auth/login', auth.login);
r.get('/auth/me', requireAuth, auth.me);

// Explorar (público)
r.get('/mentors', mentors.exploreMentors);
r.get('/mentors/price-range', mentors.priceRange);
r.get('/topics', topics.listTopics);

// Usuarios / perfiles
r.put('/users/me', requireAuth, avatarUpload.single('avatar'), users.updateMe);
r.get('/users/:id', requireAuth, users.getProfile);
r.get('/users', ...admins, users.listUsers);
r.post('/users/admin', ...admins, users.createAdmin);
r.delete('/users/:id', ...admins, users.deleteUser);

// Temas (admin)
r.post('/topics', ...admins, topics.createTopic);
r.put('/topics/:id', ...admins, topics.updateTopic);
r.delete('/topics/:id', ...admins, topics.deleteTopic);

// Mis mentorías (mentor)
r.get('/mentorships/mine', ...mentorsOnly, mentorships.myMentorships);
r.post('/mentorships', ...mentorsOnly, mentorships.createMentorship);
r.put('/mentorships/:id', ...mentorsOnly, mentorships.updateMentorship);
r.delete('/mentorships/:id', ...mentorsOnly, mentorships.deleteMentorship);

// Sesiones
r.get('/sessions/slots', ...members, sessions.availableSlots);
r.get('/sessions/slots/month', ...members, sessions.availableMonth);
r.post('/sessions', ...studentsOnly, sessions.requestSession);
r.post('/sessions/:id/review', ...studentsOnly, sessions.rateSession);
r.get('/sessions/requests', ...mentorsOnly, sessions.pendingRequests);
r.patch('/sessions/:id/accept', ...mentorsOnly, sessions.acceptRequest);
r.patch('/sessions/:id/reject', ...mentorsOnly, sessions.rejectRequest);
r.patch('/sessions/:id/link', ...mentorsOnly, sessions.updateLink);
r.patch('/sessions/:id/finish', ...mentorsOnly, sessions.finishSession);
r.post('/sessions/:id/extra', ...mentorsOnly, sessions.scheduleExtra);
r.get('/sessions/history', ...members, sessions.history);
r.get('/sessions/agenda', ...members, sessions.agenda);

// Fuera de servicio (mentor)
r.post('/unavailability', ...mentorsOnly, unav.createUnavailability);
r.delete('/unavailability/:id', ...mentorsOnly, unav.deleteUnavailability);

// Solicitudes a administración
r.post('/requests/report', requireAuth, requests.createReport);
r.post('/requests/topic', ...mentorsOnly, requests.createTopicRequest);
r.get('/requests', ...admins, requests.listRequests);
r.get('/requests/:id', ...admins, requests.getRequest);
r.patch('/requests/:id/complete', ...admins, requests.completeRequest);
r.patch('/requests/:id/reject', ...admins, requests.rejectRequest);
r.post('/requests/:id/accept-topic', ...admins, requests.acceptTopicRequest);
r.post('/requests/:id/delete-reported', ...admins, requests.deleteReportedUser);

// Notificaciones (cualquier usuario logueado)
r.get('/notifications', requireAuth, notifications.myNotifications);
r.post('/notifications/stream-ticket', requireAuth, notifications.streamTicket);
r.get('/notifications/stream', notifications.stream); // se autentica con el ticket
r.patch('/notifications/read-all', requireAuth, notifications.markAllRead);
r.patch('/notifications/:id/read', requireAuth, notifications.markRead);

// Errores del frontend
r.post('/logs', optionalAuth, logs.clientLog);

// Dashboard
r.get('/admin/dashboard', ...admins, admin.dashboard);

export default r;
