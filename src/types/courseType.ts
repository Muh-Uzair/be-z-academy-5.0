import { z } from "zod";
import type { Types } from "mongoose";
import type { CategoryType } from "../models/categoryModel";
import type { CourseType } from "../models/courseModel";
import type { UserType } from "../models/userModel";
import type { PublicUser } from "./userType";
import type { IssueCourseCertificateResponseData } from "../response-types/courseResponseTypes";
import {
  courseIdParamsSchema,
  studentIdParamsSchema,
  instructorIdParamsSchema,
  createCourseSchema,
  updateCourseSchema,
  updateCourseVerificationSchema,
  uploadCourseThumbnailSchema,
  uploadCourseVideoSchema,
  getCoursesQuerySchema,
  getPublicCoursesQuerySchema,
} from "../validations/courseValidation";

export type CourseIdParams = z.infer<typeof courseIdParamsSchema>;
export type StudentIdParams = z.infer<typeof studentIdParamsSchema>;
export type InstructorIdParams = z.infer<typeof instructorIdParamsSchema>;
export type CreateCourseBody = z.infer<typeof createCourseSchema>;
export type UpdateCourseBody = z.infer<typeof updateCourseSchema>;
export type UpdateCourseVerificationBody = z.infer<
  typeof updateCourseVerificationSchema
>;
export type UploadCourseThumbnailBody = z.infer<
  typeof uploadCourseThumbnailSchema
>;
export type UploadCourseVideoBody = z.infer<typeof uploadCourseVideoSchema>;
export type GetCoursesQuery = z.infer<typeof getCoursesQuerySchema>;
export type GetPublicCoursesQuery = z.infer<typeof getPublicCoursesQuerySchema>;

export type CourseCategoryDetails = Omit<CategoryType, "imageKey"> & {
  _id: Types.ObjectId;
};

export type CourseWithUrls = Omit<CourseType, "thumbnailKey" | "videoKey"> & {
  _id: Types.ObjectId;
  thumbnailUrl: string;
  videoUrl: string;
};

export type CourseAggregateItem = Omit<
  CourseType,
  "thumbnailKey" | "videoKey" | "instructor" | "category"
> & {
  _id: Types.ObjectId;
  thumbnailUrl: string;
  instructorDetails: PublicUser;
  categoryDetails: CourseCategoryDetails;
};

export type CourseWithVideoUrl = Omit<CourseAggregateItem, "videoKey"> & {
  videoUrl: string;
};

export type PublicCourseAggregateItem = Omit<
  CourseAggregateItem,
  | "totalRevenueInstructor"
  | "totalRevenueAdmin"
  | "verificationRejectionReason"
  | "lastVerificationRejectedAt"
>;

// An enrollment after populate() filled in the certificate's details. A
// reference is null if its document was deleted.
export type CertificateEnrollment = {
  student:
    | (Pick<UserType, "fullName" | "email" | "avatarKey"> & {
        _id: Types.ObjectId;
      })
    | null;
  course:
    | (Pick<
        CourseType,
        "title" | "slug" | "level" | "totalDurationInMinutes" | "thumbnailKey"
      > & {
        _id: Types.ObjectId;
        category: { _id: Types.ObjectId; name: string } | null;
      })
    | null;
  instructor:
    | (Pick<UserType, "fullName" | "email" | "bio" | "avatarKey"> & {
        _id: Types.ObjectId;
      })
    | null;
};

export type CourseCertificate = Omit<
  IssueCourseCertificateResponseData,
  "issuedAt" | "completedAt"
> & {
  issuedAt: Date;
  completedAt: Date;
};

export type CourseRefundEligibility =
  import("../response-types/courseResponseTypes").CourseRefundEligibility;
