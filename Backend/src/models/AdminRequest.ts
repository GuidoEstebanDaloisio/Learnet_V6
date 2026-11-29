import { Schema, model, Types } from 'mongoose';

/**
 * Solicitudes que gestionan los administradores:
 * - report: denuncia de un usuario a otro
 * - topic: pedido de un mentor para agregar un tema nuevo
 */
export const REQUEST_TYPES = ['report', 'topic'] as const;
export const REQUEST_STATUS = ['pending', 'completed', 'rejected'] as const;

const adminRequestSchema = new Schema(
  {
    type: { type: String, enum: REQUEST_TYPES, required: true, index: true },
    status: { type: String, enum: REQUEST_STATUS, default: 'pending', index: true },
    requester: { type: Types.ObjectId, ref: 'User', required: true },
    // Denuncias
    reportedUser: { type: Types.ObjectId, ref: 'User' },
    reportedUserName: { type: String }, // se guarda por si el usuario luego es eliminado
    requesterName: { type: String },
    message: { type: String, trim: true, maxlength: 2000 },
    // Pedido de tema
    topicName: { type: String, trim: true, maxlength: 80 },
    topicDescription: { type: String, trim: true, maxlength: 500 },
    rejectionReason: { type: String, trim: true, maxlength: 500 }, // obligatorio al rechazar un pedido de tema
    resolvedBy: { type: Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);

export const AdminRequest = model('AdminRequest', adminRequestSchema);
