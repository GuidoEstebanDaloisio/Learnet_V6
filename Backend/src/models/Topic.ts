import { Schema, model } from 'mongoose';

/** Normaliza el nombre para detectar repetidos: "Programación" == "programacion" */
export const topicKey = (name: string) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');

const topicSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameKey: { type: String, unique: true },
    description: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true },
);

topicSchema.pre('validate', function () {
  if (this.name) this.nameKey = topicKey(this.name);
});

export const Topic = model('Topic', topicSchema);
