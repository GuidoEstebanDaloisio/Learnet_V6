import { Request, Response } from 'express';
import { User, Topic, AdminRequest } from '../models';

export async function dashboard(_req: Request, res: Response) {
  const [byRole, topics, pendingByType] = await Promise.all([
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    Topic.countDocuments(),
    AdminRequest.aggregate([{ $match: { status: 'pending' } }, { $group: { _id: '$type', count: { $sum: 1 } } }]),
  ]);
  const roles = Object.fromEntries(byRole.map((r) => [r._id, r.count]));
  const pending = Object.fromEntries(pendingByType.map((r) => [r._id, r.count]));
  res.json({
    users: { student: roles.student ?? 0, mentor: roles.mentor ?? 0, admin: roles.admin ?? 0 },
    topics,
    pendingRequests: { total: (pending.report ?? 0) + (pending.topic ?? 0), report: pending.report ?? 0, topic: pending.topic ?? 0 },
  });
}
