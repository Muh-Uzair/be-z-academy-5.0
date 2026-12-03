import { z } from "zod";
import type { Types } from "mongoose";
import type { ReviewType } from "../models/reviewModel";
import type { CourseType } from "../models/courseModel";
import type { PublicUser } from "./userType";
import {
  reviewIdParamsSchema,
  createReviewSchema,
  updateReviewSchema,
  getReviewsQuerySchema,
  reviewByCourseParamsSchema,
  getReviewsByCourseQuerySchema,
} from "../validations/reviewValidation";

export type ReviewIdParams = z.infer<typeof reviewIdParamsSchema>;
export type CreateReviewBody = z.infer<typeof createReviewSchema>;
export type UpdateReviewBody = z.infer<typeof updateReviewSchema>;
export type GetReviewsQuery = z.infer<typeof getReviewsQuerySchema>;
export type ReviewByCourseParams = z.infer<typeof reviewByCourseParamsSchema>;
export type GetReviewsByCourseQuery = z.infer<typeof getReviewsByCourseQuerySchema>;

export type ReviewCourseSummary = Omit<
  CourseType,
  "thumbnailKey" | "videoKey"
> & {
  _id: Types.ObjectId;
};

export type ReviewListItem = Omit<
  ReviewType,
  "reviewBy" | "course" | "instructor"
> & {
  _id: Types.ObjectId;
  reviewByDetails: PublicUser;
  courseDetails: ReviewCourseSummary;
  instructorDetails: PublicUser;
};

export type PublicReviewListItem = Omit<
  ReviewListItem,
  "reviewByDetails" | "courseDetails" | "instructorDetails"
> & {
  reviewByDetails: Omit<PublicUser, "email">;
  courseDetails: Omit<
    ReviewCourseSummary,
    | "totalRevenueInstructor"
    | "totalRevenueAdmin"
    | "verificationRejectionReason"
    | "lastVerificationRejectedAt"
  >;
  instructorDetails: Omit<PublicUser, "email">;
};
