import { Request, Response } from "express";
import catchAsync from "../utils/catchAsync";
import { Role } from "../models/userModel";
import {
  createReviewService,
  getReviewsService,
  getReviewDetailsService,
  getStudentReviewByCourseService,
  getCourseReviewsService,
  updateReviewService,
  deleteReviewService,
} from "../services/reviewService";
import {
  CreateReviewBody,
  UpdateReviewBody,
  GetReviewsQuery,
  ReviewIdParams,
  ReviewByCourseParams,
  GetReviewsByCourseQuery,
} from "../types/reviewType";
import sendResponse from "../utils/sendResponse";
import { clearCacheGroups, getOrSetCache } from "../utils/redisUtil";
import {
  PUBLIC_REVIEWS_CACHE_GROUP,
  getReviewDetailsKey,
  getReviewsKey,
} from "../keys/reviewKey";
import { PUBLIC_COURSES_CACHE_GROUP } from "../keys/courseKey";
import {
  getInstructorDashboardCacheGroup,
  getStudentDashboardCacheGroup,
} from "../keys/dashboardKey";
import { CACHE_TTL_SECONDS } from "../constants/globalConstants";

export const createReview = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.user!;
    const body = req.validatedBody as CreateReviewBody;

    const review = await createReviewService(id, body);
    // Courses include their average rating
    await clearCacheGroups([
      PUBLIC_REVIEWS_CACHE_GROUP,
      PUBLIC_COURSES_CACHE_GROUP,
      getStudentDashboardCacheGroup(id),
      getInstructorDashboardCacheGroup(review.instructor.toString()),
    ]);

    sendResponse(res, 201, {
      status: "success",
      message: "Review created successfully",
      data: { review },
    });
  },
);

export const getReviews = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const query = req.validatedQuery as GetReviewsQuery;

    const { reviews, pagination } = await getOrSetCache(
      PUBLIC_REVIEWS_CACHE_GROUP,
      getReviewsKey(query),
      CACHE_TTL_SECONDS,
      () => getReviewsService(query),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Reviews fetched successfully",
      data: { reviews, pagination },
    });
  },
);

export const getReviewDetails = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as ReviewIdParams;

    const review = await getOrSetCache(
      PUBLIC_REVIEWS_CACHE_GROUP,
      getReviewDetailsKey(id),
      CACHE_TTL_SECONDS,
      () => getReviewDetailsService(id),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Review details fetched successfully",
      data: { review },
    });
  },
);

export const getReviewsByCourseId = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { courseId } = req.validatedParams as ReviewByCourseParams;
    const { id: userId, role } = req.user!;

    if (role === Role.Student) {
      const review = await getStudentReviewByCourseService(courseId, userId);
      sendResponse(res, 200, {
        status: "success",
        message: "Review details fetched successfully",
        data: { review },
      });
      return;
    }

    const query = req.validatedQuery as GetReviewsByCourseQuery;
    const { reviews, pagination } = await getCourseReviewsService(
      courseId,
      userId,
      role,
      query,
    );
    sendResponse(res, 200, {
      status: "success",
      message: "Reviews fetched successfully",
      data: { reviews, pagination },
    });
  },
);

export const updateReview = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as ReviewIdParams;
    const { id: studentId } = req.user!;
    const body = req.validatedBody as UpdateReviewBody;

    const review = await updateReviewService(id, studentId, body);
    await clearCacheGroups([
      PUBLIC_REVIEWS_CACHE_GROUP,
      PUBLIC_COURSES_CACHE_GROUP,
      getStudentDashboardCacheGroup(studentId),
      getInstructorDashboardCacheGroup(review.instructor.toString()),
    ]);

    sendResponse(res, 200, {
      status: "success",
      message: "Review updated successfully",
      data: { review },
    });
  },
);

export const deleteReview = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as ReviewIdParams;
    const { id: userId, role } = req.user!;

    const review = await deleteReviewService(id, { id: userId, role });
    // An admin can delete it too, so the student comes from the review
    await clearCacheGroups([
      PUBLIC_REVIEWS_CACHE_GROUP,
      PUBLIC_COURSES_CACHE_GROUP,
      getStudentDashboardCacheGroup(review.reviewBy.toString()),
      getInstructorDashboardCacheGroup(review.instructor.toString()),
    ]);

    sendResponse(res, 200, {
      status: "success",
      message: "Review deleted successfully",
      data: null,
    });
  },
);
