import { model, Schema, type HydratedDocument } from 'mongoose';
import { ROLES, type Role } from '../../common/constants/enums';
import { toJsonTransform } from '../../common/utils/toJsonTransform';

export interface User {
  name: string;
  email: string;
  password: string;
  role: Role;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export type UserDocument = HydratedDocument<User>;

const userSchema = new Schema<User>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 50 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'developer' },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    collection: 'users',
    toJSON: {
      transform: (document, ret) => {
        const transformed = toJsonTransform(document, ret);
        delete transformed.password;
        return transformed;
      },
    },
  },
);

export const UserModel =
  model<User>('User', userSchema);
