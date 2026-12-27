import { Request, Response } from "express";
import catchAsync from "../utils/catchAsync";
import { Role } from "../models/userModel";
import {
  getInstructorsService,
  getPublicInstructorsService,
  getStudentsService,
  getUserDetailsService,
  updateUserVerificationService,
  updateOwnProfileService,
  getOwnProfileService,
  uploadAvatarService,
} from "../services/userService";
import { getInstructorOnboardingLinkService } from "../services/stripeService";
import {
  GetInstructorsQuery,
  GetStudentsQuery,
  UserIdParams,
  UpdateUserVerificationBody,
  UpdateProfileBody,
  UserRoleQuery,
  UploadAvatarBody,
} from "../types/userType";
import sendResponse from "../utils/sendResponse";
import { clearCacheGroups, getOrSetCache } from "../utils/redisUtil";
import {
  PUBLIC_INSTRUCTORS_CACHE_GROUP,
  getPublicInstructorsKey,
} from "../keys/userKey";
import { PUBLIC_COURSES_CACHE_GROUP } from "../keys/courseKey";
import { PUBLIC_REVIEWS_CACHE_GROUP } from "../keys/reviewKey";
import { ADMIN_DASHBOARD_CACHE_GROUP } from "../keys/dashboardKey";
import { CACHE_TTL_SECONDS } from "../constants/globalConstants";

export const getInstructors = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const query = req.validatedQuery as GetInstructorsQuery;
    const { id, role } = req.user!;

    const { instructors, pagination } = await getInstructorsService(query, {
      id,
      role,
    });

    sendResponse(res, 200, {
      status: "success",
      message: "Instructors fetched successfully",
      data: { instructors, pagination },
    });
  },
);

export const getPublicInstructors = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const query = req.validatedQuery as GetInstructorsQuery;

    const { instructors, pagination } = await getOrSetCache(
      PUBLIC_INSTRUCTORS_CACHE_GROUP,
      getPublicInstructorsKey(query),
      CACHE_TTL_SECONDS,
      () => getPublicInstructorsService(query),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Public instructors fetched successfully",
      data: { instructors, pagination },
    });
  },
);

export const getStudents = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const query = req.validatedQuery as GetStudentsQuery;
    const { id, role } = req.user!;

    const { students, pagination } = await getStudentsService(query, {
      id,
      role,
    });

    sendResponse(res, 200, {
      status: "success",
      message: "Students fetched successfully",
      data: { students, pagination },
    });
  },
);

export const getUserDetails = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as UserIdParams;
    const { role } = req.validatedQuery as UserRoleQuery;
    const requester = req.user!;

    const user = await getUserDetailsService(id, role, requester);

    sendResponse(res, 200, {
      status: "success",
      message: `${role.charAt(0).toUpperCase() + role.slice(1)} details fetched successfully`,
      data: { user },
    });
  },
);

export const getInstructorOnboardingLink = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const instructorId = req.user!.id;

    const data = await getInstructorOnboardingLinkService(instructorId);

    sendResponse(res, 200, {
      status: "success",
      message: "Stripe onboarding link generated successfully",
      data,
    });
  },
);

export const updateProfile = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id, role } = req.user!;
    const body = req.validatedBody as UpdateProfileBody;

    const user = await updateOwnProfileService(id, role, body);

    // Public reviews include the student's name and avatar
    if (role === Role.Student) {
      await clearCacheGroups([PUBLIC_REVIEWS_CACHE_GROUP]);
    }

    // Public courses and reviews include the instructor's details
    if (role === Role.Instructor) {
      await clearCacheGroups([
        PUBLIC_INSTRUCTORS_CACHE_GROUP,
        PUBLIC_COURSES_CACHE_GROUP,
        PUBLIC_REVIEWS_CACHE_GROUP,
      ]);
    }

    sendResponse(res, 200, {
      status: "success",
      message: "Profile updated successfully",
      data: { user },
    });
  },
);

export const getProfile = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.user!;
    const user = await getOwnProfileService(id);

    sendResponse(res, 200, {
      status: "success",
      message: "Profile fetched successfully",
      data: { user },
    });
  },
);

export const updateUserVerification = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as UserIdParams;
    const { role } = req.validatedQuery as UserRoleQuery;
    const body = req.validatedBody as UpdateUserVerificationBody;

    const user = await updateUserVerificationService(
      id,
      role,
      body,
    );
    // The admin dashboard lists recent users with their verification status
    await clearCacheGroups([
      PUBLIC_INSTRUCTORS_CACHE_GROUP,
      PUBLIC_COURSES_CACHE_GROUP,
      PUBLIC_REVIEWS_CACHE_GROUP,
      ADMIN_DASHBOARD_CACHE_GROUP,
    ]);

    sendResponse(res, 200, {
      status: "success",
      message: body.isVerified
        ? `${role.charAt(0).toUpperCase() + role.slice(1)} approved successfully`
        : `${role.charAt(0).toUpperCase() + role.slice(1)} rejected successfully`,
      data: { user },
    });
  },
);

export const uploadAvatar = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const body = req.validatedBody as UploadAvatarBody;

    const { uploadUrl, fields, key } = await uploadAvatarService(body);

    sendResponse(res, 200, {
      status: "success",
      message: "Avatar upload URL generated successfully",
      data: { uploadUrl, fields, key },
    });
  },
);
