import { Schema, model, InferSchemaType, HydratedDocument } from 'mongoose';
import bcrypt from 'bcryptjs';

export const ROLES = ['admin', 'mentor', 'student'] as const;
export type Role = (typeof ROLES)[number];

/** Franja horaria laboral de un mentor. day: 0=Domingo ... 6=Sábado */
const scheduleSchema = new Schema(
  {
    day: { type: Number, min: 0, max: 6, required: true },
    from: { type: String, match: /^\d{2}:\d{2}$/, required: true },
    to: { type: String, match: /^\d{2}:\d{2}$/, required: true },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    birthDate: { type: Date, required: true },
    avatar: { type: String, default: null }, // ruta relativa en /uploads; null => avatar con inicial

    // Solo administradores: credencial (visible únicamente para sí mismo)
    credential: { type: String, select: false },

    // Solo mentores
    experience: { type: String, maxlength: 2000 },
    about: { type: String, maxlength: 2000 },
    price: { type: Number, min: 0 },
    schedule: { type: [scheduleSchema], default: undefined },
    available: { type: Boolean, default: undefined },
    ratingAvg: { type: Number, default: undefined },
    ratingCount: { type: Number, default: undefined },
  },
  { timestamps: true }, // createdAt = fecha de ingreso
);

userSchema.index({ role: 1, createdAt: -1 });

userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10);
  }
  if (this.role === 'mentor') {
    if (this.available === undefined) this.available = true;
    if (this.ratingAvg === undefined) this.ratingAvg = 0;
    if (this.ratingCount === undefined) this.ratingCount = 0;
    if (!this.schedule) this.set('schedule', []);
  }
});

userSchema.methods.comparePassword = function (plain: string) {
  return bcrypt.compare(plain, this.password);
};

userSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export type UserAttrs = InferSchemaType<typeof userSchema>;
export type UserDoc = HydratedDocument<UserAttrs> & { comparePassword(plain: string): Promise<boolean> };
export const User = model('User', userSchema);
