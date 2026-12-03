import bcrypt from "bcryptjs";
import type { HydratedDocument } from "mongoose";
import type { UserType } from "../models/userModel";
import type { SigninUser } from "../types/authType";
import { OTP_EXPIRY_IN_MS } from "../constants/authConstant";
import { getPublicS3Url } from "./s3Util";

export const generateOtp = (): string =>
  Math.floor(100000 + Math.random() * 900000).toString();

export const createOtpExpiry = (): Date => new Date(Date.now() + OTP_EXPIRY_IN_MS);

export const hashPassword = async (password: string): Promise<string> => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};

export const verifyPassword = (
  password: string,
  hashedPassword: string,
): Promise<boolean> => bcrypt.compare(password, hashedPassword);

export const formatSigninUser = (
  user: HydratedDocument<UserType>,
): SigninUser => ({
  _id: user._id.toString(),
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  avatar: user.avatarKey ? getPublicS3Url(user.avatarKey) : null,
  bio: user.bio,
  highestEducation: user.highestEducation,
  yearsOfExperience: user.yearsOfExperience,
  isVerified: user.isVerified,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});
