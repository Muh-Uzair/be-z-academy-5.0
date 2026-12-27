import { HydratedDocument } from "mongoose";
import ReviewModel, { ReviewType } from "../models/reviewModel";
import AppError from "./appError";
import { Role } from "../models/userModel";
import { formatUserAvatarUrl } from "./userUtil";
import type {
  PublicReviewListItem,
  ReviewListItem,
} from "../types/reviewType";

export const getReviewOrThrow = async (
  id: string,
): Promise<HydratedDocument<ReviewType>> => {
  const review = await ReviewModel.findById(id);
  if (!review) {
    throw new AppError(404, "Review not found");
  }
  return review;
};

export const verifyReviewOwnershipOrThrow = (
  review: HydratedDocument<ReviewType>,
  studentId: string,
): void => {
  if (review.reviewBy.toString() !== studentId) {
    throw new AppError(403, "You do not have permission to modify this review");
  }
};

export const verifyReviewDeletePermissionOrThrow = (
  review: HydratedDocument<ReviewType>,
  user: { id: string; role: Role },
): void => {
  if (user.role === Role.Admin) {
    return;
  }

  if (user.role === Role.Student && review.reviewBy.toString() === user.id) {
    return;
  }

  throw new AppError(403, "You do not have permission to delete this review");
};

export const formatReviewUsers = <T extends ReviewListItem | PublicReviewListItem>(
  review: T,
): T => ({
  ...review,
  ...(review.reviewByDetails && {
    reviewByDetails: formatUserAvatarUrl(review.reviewByDetails),
  }),
  ...(review.instructorDetails && {
    instructorDetails: formatUserAvatarUrl(review.instructorDetails),
  }),
});
