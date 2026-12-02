import {
  SignupBody,
  VerifyOtpBody,
  ResendOtpBody,
  SigninBody,
  ForgetPasswordBody,
  ResetPasswordBody,
} from "../types/authType";
import AppError from "../utils/appError";
import UserModel from "../models/userModel";
import bcrypt from "bcryptjs";
import { sendOtpEmail } from "../utils/email";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt";
import { USER_PUBLIC_PROJECTION } from "./userService";
import { getPublicS3Url } from "./s3Service";
import { withMongoTransaction } from "../utils/mongoTransaction";

// FUNCTION
export const signupService = async (body: SignupBody): Promise<null> => {
  // Step 1: Check if email already exists
  const existingUser = await UserModel.findOne({ email: body.email });
  if (existingUser) {
    throw new AppError(400, "Email already in use");
  }

  // Step 2: Hash the password
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(body.password, salt);

  // Step 3: Instructors are verified by Admin, not by OTP
  if (body.role === "instructor") {
    await UserModel.create({
      ...body,
      password: hashedPassword,
    });

    return null;
  }

  // Step 4: Generate 6-digit random OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Step 5: Calculate OTP expiry (10 minutes from now)
  const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

  return withMongoTransaction(async (session, setStep) => {
    // Recheck inside the transaction to handle concurrent signup requests.
    setStep("checking whether the signup email is already registered");
    const concurrentUser = await UserModel.findOne({
      email: body.email,
    }).session(session);
    if (concurrentUser) {
      throw new AppError(400, "Email already in use");
    }

    setStep("creating the student account");
    await UserModel.create(
      [
        {
          ...body,
          password: hashedPassword,
          otp,
          otpExpires,
        },
      ],
      { session },
    );

    setStep("sending the signup verification OTP email");
    await sendOtpEmail({
      email: body.email,
      otp,
      fullName: body.fullName,
    });

    return null;
  });
};

// FUNCTION
export const verifyOtpService = async (body: VerifyOtpBody): Promise<null> => {
  // Step 1: Find user by email
  const user = await UserModel.findOne({ email: body.email });
  if (!user) {
    throw new AppError(404, "User not found");
  }

  // Step 2: Check if already verified
  if (user.isVerified) {
    throw new AppError(400, "Account is already verified");
  }

  // Step 3: Verify OTP
  if (user.otp !== body.otp) {
    throw new AppError(400, "Invalid OTP");
  }

  // Step 4: Check if OTP is expired
  if (!user.otpExpires || user.otpExpires.getTime() < Date.now()) {
    throw new AppError(400, "OTP has expired");
  }

  // Step 5: Mark user as verified and clear OTP fields
  user.isVerified = true;
  user.otp = null;
  user.otpExpires = null;
  await user.save();

  return null;
};

// FUNCTION
export const resendOtpService = async (body: ResendOtpBody): Promise<null> => {
  return withMongoTransaction(async (session, setStep) => {
    setStep("finding the account for OTP resend");
    const user = await UserModel.findOne({ email: body.email }).session(session);
    if (!user) {
      throw new AppError(404, "User not found");
    }

    if (user.isVerified) {
      throw new AppError(400, "Account is already verified");
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    setStep("saving the replacement OTP");
    user.otp = otp;
    user.otpExpires = otpExpires;
    await user.save({ session });

    setStep("sending the replacement OTP email");
    await sendOtpEmail({
      email: user.email,
      otp,
      fullName: user.fullName,
    });

    return null;
  });
};

// FUNCTION
export const signinService = async (
  body: SigninBody,
): Promise<{
  accessToken: string;
  refreshToken: string;
  user: {
    _id: string;
    fullName: string;
    email: string;
    role: "admin" | "instructor" | "student";
    avatar: string | null;
    bio: string;
    highestEducation: string;
    yearsOfExperience: number;
    isVerified: boolean;
    createdAt: Date;
    updatedAt: Date;
  };
}> => {
  // Step 1: Find user by email (select password explicitly; public fields via projection)
  const user = await UserModel.findOne({ email: body.email }).select(
    `+password ${USER_PUBLIC_PROJECTION}`,
  );
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  // Step 2: Check password
  const isPasswordCorrect = await bcrypt.compare(body.password, user.password);
  if (!isPasswordCorrect) {
    throw new AppError(401, "Invalid email or password");
  }

  // Step 3: Check if account is verified
  if (!user.isVerified) {
    const message =
      user.role === "instructor"
        ? "Your account is pending Admin approval"
        : "Please verify your account before signing in";
    throw new AppError(403, message);
  }

  // Step 4: Issue tokens
  const payload = { id: user._id.toString(), role: user.role };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  return {
    accessToken,
    refreshToken,
    user: {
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
    },
  };
};

// FUNCTION
export const forgetPasswordService = async (
  body: ForgetPasswordBody,
): Promise<null> => {
  return withMongoTransaction(async (session, setStep) => {
    setStep("finding the account for password reset");
    const user = await UserModel.findOne({ email: body.email }).session(session);
    if (!user) {
      throw new AppError(404, "User not found");
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    setStep("saving the password-reset OTP");
    user.otp = otp;
    user.otpExpires = otpExpires;
    await user.save({ session });

    setStep("sending the password-reset OTP email");
    await sendOtpEmail({
      email: user.email,
      otp,
      fullName: user.fullName,
    });

    return null;
  });
};

// FUNCTION
export const resetPasswordService = async (
  body: ResetPasswordBody,
): Promise<null> => {
  // Step 1: Find the user by email and check the OTP belongs to them. An
  // unknown email gets the same response as a wrong OTP, so this endpoint
  // can't be used to probe which emails are registered.
  const user = await UserModel.findOne({ email: body.email });
  if (!user || !user.otp || user.otp !== body.otp) {
    throw new AppError(400, "Invalid OTP");
  }

  // Step 2: Check if OTP is expired
  if (!user.otpExpires || user.otpExpires.getTime() < Date.now()) {
    throw new AppError(400, "OTP has expired");
  }

  // Step 3: Hash the new password
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(body.newPassword, salt);

  // Step 4: Update password and clear OTP fields
  user.password = hashedPassword;
  user.otp = null;
  user.otpExpires = null;
  await user.save();

  return null;
};

// FUNCTION
export const rotateTokenService = async (
  refreshToken: string | undefined,
): Promise<{ accessToken: string; refreshToken: string }> => {
  // Step 1: Ensure refresh token was provided
  if (!refreshToken) {
    throw new AppError(401, "Refresh token is missing");
  }

  // Step 2: Verify refresh token
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, "Invalid or expired refresh token");
  }

  // Step 3: Ensure user still exists
  const user = await UserModel.findById(decoded.id);
  if (!user) {
    throw new AppError(401, "User no longer exists");
  }

  // Step 4: Issue new access and refresh tokens
  const payload = { id: user._id.toString(), role: user.role };
  const newAccessToken = signAccessToken(payload);
  const newRefreshToken = signRefreshToken(payload);

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};
