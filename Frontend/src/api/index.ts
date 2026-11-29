import { api } from './client';
import type {
  AdminRequest, AppNotification, DashboardStats, DayAvailability, MentorSummary, Mentorship, Paged, Review, Role, Session, Topic, Unavailability, User,
} from '../types';

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data);

export const authApi = {
  login: (email: string, password: string) => data<{ token: string; user: User }>(api.post('/auth/login', { email, password })),
  register: (body: Record<string, unknown>) => data<{ token: string; user: User }>(api.post('/auth/register', body)),
  me: () => data<User>(api.get('/auth/me')),
};

export interface ExploreParams {
  search?: string;
  topic?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  page?: number;
  pageSize?: number;
}

export const mentorsApi = {
  explore: (params: ExploreParams) => data<Paged<MentorSummary>>(api.get('/mentors', { params })),
  priceRange: () => data<{ min: number; max: number }>(api.get('/mentors/price-range')),
};

export const usersApi = {
  profile: (id: string) => data<{ user: User; mentorships?: Mentorship[]; reviews?: Review[] }>(api.get(`/users/${id}`)),
  updateMe: (form: FormData) => data<User>(api.put('/users/me', form)),
  list: (params: { search?: string; roles?: Role[]; sort?: string }) =>
    data<User[]>(api.get('/users', { params: { ...params, roles: params.roles?.join(',') } })),
  createAdmin: (body: Record<string, unknown>) => data<User>(api.post('/users/admin', body)),
  remove: (id: string, credential?: string) => data(api.delete(`/users/${id}`, { data: { credential } })),
};

export const topicsApi = {
  list: (params?: { search?: string; sort?: string }) => data<Topic[]>(api.get('/topics', { params })),
  create: (body: { name: string; description?: string }) => data<Topic>(api.post('/topics', body)),
  update: (id: string, body: { name: string; description?: string }) => data<Topic>(api.put(`/topics/${id}`, body)),
  remove: (id: string) => data(api.delete(`/topics/${id}`)),
};

export const mentorshipsApi = {
  mine: (params: { search?: string; sort?: string }) => data<Mentorship[]>(api.get('/mentorships/mine', { params })),
  create: (body: { title: string; description: string; topics: string[] }) => data<Mentorship>(api.post('/mentorships', body)),
  update: (id: string, body: { title: string; description: string; topics: string[] }) => data<Mentorship>(api.put(`/mentorships/${id}`, body)),
  remove: (id: string) => data(api.delete(`/mentorships/${id}`)),
};

export const sessionsApi = {
  slots: (params: { mentorshipId: string; day: string; studentId?: string }) => data<string[]>(api.get('/sessions/slots', { params })),
  monthSlots: (params: { mentorshipId: string; month: string; studentId?: string }) =>
    data<Record<string, DayAvailability>>(api.get('/sessions/slots/month', { params })),
  request: (body: { mentorshipId: string; date: string; message?: string }) => data<Session>(api.post('/sessions', body)),
  pending: () => data<Session[]>(api.get('/sessions/requests')),
  accept: (id: string, meetingLink: string) => data<Session>(api.patch(`/sessions/${id}/accept`, { meetingLink })),
  reject: (id: string, reason?: string) => data(api.patch(`/sessions/${id}/reject`, { reason })),
  updateLink: (id: string, meetingLink: string) => data<Session>(api.patch(`/sessions/${id}/link`, { meetingLink })),
  finish: (id: string) => data<Session>(api.patch(`/sessions/${id}/finish`)),
  extra: (id: string, date: string) => data<Session>(api.post(`/sessions/${id}/extra`, { date })),
  review: (id: string, body: { rating: number; comment?: string }) => data(api.post(`/sessions/${id}/review`, body)),
  history: (params: { search?: string; status?: string; sort?: string }) => data<Session[]>(api.get('/sessions/history', { params })),
  agenda: (params: { search?: string; sort?: string }) =>
    data<{ sessions: Session[]; unavailability: Unavailability[] }>(api.get('/sessions/agenda', { params })),
};

export const unavailabilityApi = {
  create: (body: { day?: string; from?: string; to?: string }) => data<Unavailability>(api.post('/unavailability', body)),
  remove: (id: string) => data(api.delete(`/unavailability/${id}`)),
};

export const requestsApi = {
  report: (reportedUser: string, message: string) => data(api.post('/requests/report', { reportedUser, message })),
  topic: (topicName: string, topicDescription: string) => data(api.post('/requests/topic', { topicName, topicDescription })),
  list: (params: { search?: string; filters?: string[]; sort?: string }) =>
    data<AdminRequest[]>(api.get('/requests', { params: { ...params, filters: params.filters?.join(',') } })),
  get: (id: string) => data<AdminRequest>(api.get(`/requests/${id}`)),
  complete: (id: string) => data(api.patch(`/requests/${id}/complete`)),
  reject: (id: string, reason?: string) => data(api.patch(`/requests/${id}/reject`, { reason })),
  acceptTopic: (id: string, body: { name: string; description: string }) => data(api.post(`/requests/${id}/accept-topic`, body)),
  deleteReported: (id: string) => data(api.post(`/requests/${id}/delete-reported`)),
};

export const adminApi = {
  dashboard: () => data<DashboardStats>(api.get('/admin/dashboard')),
};

export const notificationsApi = {
  mine: () => data<{ items: AppNotification[]; unread: number }>(api.get('/notifications')),
  markRead: (id: string) => data<AppNotification>(api.patch(`/notifications/${id}/read`)),
  markAllRead: () => data(api.patch('/notifications/read-all')),
  streamTicket: () => data<{ ticket: string }>(api.post('/notifications/stream-ticket')),
};
