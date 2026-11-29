export type Role = 'admin' | 'mentor' | 'student';

export interface ScheduleSlot {
  day: number; // 0 = domingo ... 6 = sábado
  from: string; // "HH:mm"
  to: string;
}

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  birthDate: string;
  avatar?: string | null;
  createdAt: string;
  credential?: string;
  experience?: string;
  about?: string;
  price?: number;
  schedule?: ScheduleSlot[];
  available?: boolean;
  ratingAvg?: number;
  ratingCount?: number;
}

export type UserRef = Pick<User, '_id' | 'firstName' | 'lastName' | 'avatar'> | null;

export interface Topic {
  _id: string;
  name: string;
  description?: string;
  createdAt?: string;
}

export interface Mentorship {
  _id: string;
  mentor: string;
  title: string;
  description: string;
  topics: Topic[];
  createdAt: string;
}

export type SessionStatus = 'pending' | 'scheduled' | 'rejected' | 'finished' | 'cancelled';

export interface Session {
  _id: string;
  mentorship: Mentorship | null;
  mentor: UserRef;
  student: UserRef;
  date: string;
  endDate: string;
  status: SessionStatus;
  message?: string;
  meetingLink?: string;
  linkLocked?: boolean;
  reviewed?: boolean;
}

export interface Review {
  _id: string;
  rating: number;
  comment?: string;
  createdAt: string;
  student: UserRef;
  mentorship: { _id: string; title: string } | null;
}

export interface MentorSummary extends User {
  topics: Topic[];
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Unavailability {
  _id: string;
  from: string;
  to: string;
  allDay?: boolean;
}

export interface AdminRequest {
  _id: string;
  type: 'report' | 'topic';
  status: 'pending' | 'completed' | 'rejected';
  requester: UserRef | string;
  requesterName?: string;
  reportedUser?: (UserRef & { email?: string; role?: Role }) | string | null;
  reportedUserName?: string;
  message?: string;
  topicName?: string;
  topicDescription?: string;
  createdAt: string;
  resolvedAt?: string;
  rejectionReason?: string;
  resolvedBy?: UserRef;
}

export interface DashboardStats {
  users: Record<Role, number>;
  topics: number;
  pendingRequests: { total: number; report: number; topic: number };
}

export interface AppNotification {
  _id: string;
  type:
    | 'topic_accepted'
    | 'topic_rejected'
    | 'session_requested'
    | 'session_accepted'
    | 'session_rejected'
    | 'session_scheduled'
    | 'session_finished'
    | 'session_cancelled'
    | 'admin_request';
  title: string;
  message?: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

/** Disponibilidad de un día en el calendario para pedir sesión */
export interface DayAvailability {
  level: 'none' | 'few' | 'ok';
  free: number;
}
