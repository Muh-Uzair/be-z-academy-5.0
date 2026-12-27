import { z } from "zod";
import type { Types } from "mongoose";
import type { UserType } from "../models/userModel";
import {
  getInstructorsQuerySchema,
  getStudentsQuerySchema,
  userIdParamsSchema,
  updateUserVerificationSchema,
  updateProfileSchema,
  userRoleQuerySchema,
  uploadAvatarSchema,
} from "../validations/userValidation";

export type GetInstructorsQuery = z.infer<typeof getInstructorsQuerySchema>;
export type GetStudentsQuery = z.infer<typeof getStudentsQuerySchema>;
export type UserIdParams = z.infer<typeof userIdParamsSchema>;
export type UpdateUserVerificationBody = z.infer<
  typeof updateUserVerificationSchema
>;
export type UpdateProfileBody = z.infer<typeof updateProfileSchema>;
export type UserRoleQuery = z.infer<typeof userRoleQuerySchema>;
export type UploadAvatarBody = z.infer<typeof uploadAvatarSchema>;

export type PublicUserFields = Pick<
  UserType,
  | "fullName"
  | "email"
  | "role"
  | "avatarKey"
  | "bio"
  | "highestEducation"
  | "yearsOfExperience"
  | "isVerified"
  | "createdAt"
  | "updatedAt"
>;

// The same fields as stored in the database, before the avatar becomes a URL
export type PublicUserRecord = PublicUserFields & { _id: Types.ObjectId };

export type PublicUser = Omit<PublicUserFields, "avatarKey"> & {
  _id: Types.ObjectId;
  avatar: string | null;
};

// A user after its avatarKey was swapped for a public URL
export type UserWithAvatarUrl<T> = Omit<T, "avatarKey" | "avatar"> & {
  avatar: string | null;
};

export type UserDetails = PublicUser & { stripeOnboardingComplete?: boolean };
export type InstructorListItem = PublicUser;
export type StudentListItem = InstructorListItem;

