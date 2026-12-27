import type { ClientSession, HydratedDocument } from "mongoose";
import AppError from "./appError";
import UserModel, { Role } from "../models/userModel";
import type { PublicUserFields } from "../types/userType";
import { getPublicS3Url } from "./s3Util";

export const formatUserAvatarUrl = (user: any) => {
  if (!user) return user;

  const plainUser = typeof user.toObject === "function" ? user.toObject() : user;
  const { avatarKey, ...rest } = plainUser;

  return {
    ...rest,
    avatar: avatarKey ? getPublicS3Url(avatarKey) : null,
  };
};

export const USER_PUBLIC_PROJECTION =
  "_id fullName email role avatarKey bio highestEducation yearsOfExperience isVerified createdAt updatedAt";

// Role rules for who may view whose details (GET /users/user/:id):
//   admin      → anyone
//   instructor → other instructors, and students (only those enrolled in one
//                of their own courses - that check needs the database, so the
//                service does it); never admins
//   student    → instructors only; never other students or admins
// Everyone may always view their own record (GET /auth/me relies on this).
export const verifyUserViewAccessOrThrow = (
  targetId: string,
  targetRole: Role,
  requester: { id: string; role: Role },
): void => {
  const isOwnRecord =
    targetId === requester.id && targetRole === requester.role;

  if (isOwnRecord) {
    return;
  }

  if (requester.role === Role.Student && targetRole !== Role.Instructor) {
    throw new AppError(
      403,
      `You do not have permission to view this ${targetRole}'s details`,
    );
  }

  if (requester.role === Role.Instructor && targetRole === Role.Admin) {
    throw new AppError(
      403,
      `You do not have permission to view this ${targetRole}'s details`,
    );
  }
};

export const updateUserOrThrow = async (
  id: string,
  updateData: Record<string, unknown>,
  session?: ClientSession,
): Promise<HydratedDocument<PublicUserFields>> => {
  // Step 1: Apply the update, restricted to the same public projection as
  // every other user-facing read, since only `password` has `select: false`
  // and findByIdAndUpdate would otherwise return otp/stripe/internal fields
  const updatedUser = await UserModel.findByIdAndUpdate(id, updateData, {
    new: true,
    runValidators: true,
    session,
  }).select(USER_PUBLIC_PROJECTION);

  // Step 2: Ensure the user existed
  if (!updatedUser) {
    throw new AppError(404, "User not found");
  }

  return updatedUser;
};
