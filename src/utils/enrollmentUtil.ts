import { Types } from "mongoose";
import { getPublicS3Url } from "../services/s3Service";
import { formatUserAvatarUrl } from "./userUtil";
import type {
  EnrollmentAggregateItem,
  EnrollmentListItem,
} from "../types/enrollmentType";
import AppError from "./appError";
import { Role } from "../models/userModel";

// Only the fields this check actually reads — matches the shape left after
// ENROLLMENT_LOOKUP_STAGES' final $project, which drops the raw
// student/instructor ObjectId fields in favor of the joined *Details docs.
export interface EnrollmentAccessSubject {
  studentDetails?: { _id: Types.ObjectId };
  instructorDetails?: { _id: Types.ObjectId };
}

export const verifyEnrollmentAccessOrThrow = (
  enrollment: EnrollmentAccessSubject,
  user: { userId: string; role: string },
): void => {
  if (
    user.role === Role.Instructor &&
    enrollment.instructorDetails?._id?.toString() !== user.userId
  ) {
    throw new AppError(
      403,
      "You do not have permission to access this enrollment",
    );
  }

  if (
    user.role === Role.Student &&
    enrollment.studentDetails?._id?.toString() !== user.userId
  ) {
    throw new AppError(
      403,
      "You do not have permission to access this enrollment",
    );
  }
};

export const withCourseThumbnailUrl = (
  enrollment: EnrollmentAggregateItem,
): EnrollmentListItem => {
  const { thumbnailKey, ...courseDetails } = enrollment.courseDetails;

  const formatted = { ...enrollment };
  if (formatted.studentDetails) {
    formatted.studentDetails = formatUserAvatarUrl(
      formatted.studentDetails,
    ) as any;
  }
  if (formatted.instructorDetails) {
    formatted.instructorDetails = formatUserAvatarUrl(
      formatted.instructorDetails,
    ) as any;
  }

  return {
    ...formatted,
    courseDetails: {
      ...courseDetails,
      thumbnailUrl: getPublicS3Url(thumbnailKey),
    },
  } as unknown as EnrollmentListItem;
};
