import { randomUUID } from "crypto";
import type { HydratedDocument, PipelineStage } from "mongoose";
import { Types } from "mongoose";
import CourseModel from "../models/courseModel";
import ReviewModel from "../models/reviewModel";
import AppError from "./appError";
import { getPresignedGetUrlService } from "../services/s3Service";
import { formatUserAvatarUrl } from "./userUtil";
import { COURSE_LOOKUP_STAGES } from "../pipelines/coursePipeline";
import type { CourseType } from "../models/courseModel";
import type {
  CourseAggregateItem,
  CourseWithUrls,
  CourseWithVideoUrl,
  PublicCourseAggregateItem,
} from "../types/courseType";
import type { PublicUserRecord } from "../types/userType";

export const buildSlug = (title: string): string => {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return `${base}-${randomUUID().slice(0, 8)}`;
};

export const getOwnedCourseOrThrow = async (id: string, instructorId: string) => {
  const course = await CourseModel.findById(id);

  if (!course) {
    throw new AppError(404, "Course not found");
  }

  if (course.instructor.toString() !== instructorId) {
    throw new AppError(403, "You do not have permission to access this course");
  }

  return course;
};

// Recomputes averageRating/totalReviews from the Review collection itself
// (rather than incrementing/decrementing on each write), so the course's
// stats stay correct even if a review was ever created/updated/deleted
// outside the normal service flow.
export const recalculateCourseRatingStats = async (
  courseId: string,
): Promise<void> => {
  const [stats] = await ReviewModel.aggregate([
    { $match: { course: new Types.ObjectId(courseId) } },
    {
      $group: {
        _id: null,
        averageRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  await CourseModel.updateOne(
    { _id: courseId },
    {
      $set: {
        averageRating: stats ? Math.round(stats.averageRating * 10) / 10 : 0,
        totalReviews: stats ? stats.totalReviews : 0,
      },
    },
  );
};

export const withSignedVideoUrl = async (
  course: HydratedDocument<CourseType> | CourseAggregateItem,
): Promise<CourseWithUrls | CourseWithVideoUrl> => {
  const isDocument =
    typeof (course as HydratedDocument<CourseType>).toJSON === "function";
  const plain = (
    isDocument ? (course as HydratedDocument<CourseType>).toJSON() : course
  ) as CourseType & Record<string, unknown>;

  const videoKey =
    (plain.videoKey as string) ?? (course as CourseType).videoKey;
  const videoUrl = await getPresignedGetUrlService(videoKey);

  const rest = { ...plain };
  Reflect.deleteProperty(rest, "videoKey");

  if (rest.instructorDetails) {
    rest.instructorDetails = formatUserAvatarUrl(
      rest.instructorDetails as PublicUserRecord,
    );
  }

  return { ...rest, videoUrl } as unknown as CourseWithUrls;
};

export const findCourseWithLookups = async (
  matchStage: Record<string, unknown>,
  extraStages: PipelineStage[] = [],
): Promise<CourseAggregateItem | undefined> => {
  const [course] = await CourseModel.aggregate([
    { $match: matchStage },
    ...COURSE_LOOKUP_STAGES,
    ...extraStages,
  ]);

  return course;
};

export const toPublicCourse = (
  course: CourseAggregateItem,
): PublicCourseAggregateItem => {
  const rest = { ...course };
  Reflect.deleteProperty(rest, "videoKey");

  if (rest.instructorDetails) {
    rest.instructorDetails = formatUserAvatarUrl(rest.instructorDetails);
  }

  return rest as PublicCourseAggregateItem;
};

