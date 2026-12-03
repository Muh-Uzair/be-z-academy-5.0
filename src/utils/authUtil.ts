import bcrypt from "bcryptjs";
import { OTP_EXPIRY_IN_MS } from "../constants/authConstant";

export const generateOtp = (): string =>
  Math.floor(100000 + Math.random() * 900000).toString();

export const createOtpExpiry = (): Date => new Date(Date.now() + OTP_EXPIRY_IN_MS);

export const hashPassword = async (password: string): Promise<string> => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
};
