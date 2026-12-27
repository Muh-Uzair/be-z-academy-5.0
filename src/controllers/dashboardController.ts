import { Request, Response } from "express";
import catchAsync from "../utils/catchAsync";
import sendResponse from "../utils/sendResponse";
import {
  DashboardQuery,
  AdminDashboardData,
  InstructorDashboardData,
  StudentDashboardData,
} from "../types/dashboardType";
import {
  getAdminDashboardService,
  getInstructorDashboardService,
  getStudentDashboardService,
} from "../services/dashboardService";
import { getOrSetCache } from "../utils/redisUtil";
import {
  ADMIN_DASHBOARD_CACHE_GROUP,
  STUDENT_DASHBOARD_KEY,
  getDashboardKey,
  getInstructorDashboardCacheGroup,
  getStudentDashboardCacheGroup,
} from "../keys/dashboardKey";
import { CACHE_TTL_SECONDS } from "../constants/globalConstants";

export const getAdminDashboard = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user;
    const { period } = req.validatedQuery as DashboardQuery;

    const data: AdminDashboardData = await getOrSetCache(
      ADMIN_DASHBOARD_CACHE_GROUP,
      getDashboardKey(period),
      CACHE_TTL_SECONDS,
      () => getAdminDashboardService(user, period),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Admin dashboard fetched successfully",
      data,
    });
  },
);

export const getInstructorDashboard = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;
    const { period } = req.validatedQuery as DashboardQuery;

    const data: InstructorDashboardData = await getOrSetCache(
      getInstructorDashboardCacheGroup(user.id),
      getDashboardKey(period),
      CACHE_TTL_SECONDS,
      () => getInstructorDashboardService(user, period),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Instructor dashboard fetched successfully",
      data,
    });
  },
);

export const getStudentDashboard = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user!;

    const data: StudentDashboardData = await getOrSetCache(
      getStudentDashboardCacheGroup(user.id),
      STUDENT_DASHBOARD_KEY,
      CACHE_TTL_SECONDS,
      () => getStudentDashboardService(user),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Student dashboard fetched successfully",
      data,
    });
  },
);
