import { getPublicS3Url } from "./s3Util";
import { formatUserAvatarUrl } from "./userUtil";
import type {
  EnrollmentAccessSubject,
  EnrollmentAggregateItem,
  EnrollmentListItem,
} from "../types/enrollmentType";
import AppError from "./appError";
import { Role } from "../models/userModel";

export const verifyEnrollmentAccessOrThrow = (
  enrollment: EnrollmentAccessSubject,
  user: { userId: string; role: Role },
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
    formatted.studentDetails = formatUserAvatarUrl(formatted.studentDetails);
  }
  if (formatted.instructorDetails) {
    formatted.instructorDetails = formatUserAvatarUrl(formatted.instructorDetails);
  }

  return {
    ...formatted,
    courseDetails: {
      ...courseDetails,
      thumbnailUrl: getPublicS3Url(thumbnailKey),
    },
  } as unknown as EnrollmentListItem;
};
