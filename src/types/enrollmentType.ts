import { z } from "zod";
import type { Types } from "mongoose";
import type { EnrollmentType } from "../models/enrollmentModel";
import type { CourseType } from "../models/courseModel";
import type { TransactionType } from "../models/transactionModel";
import type { PublicUser } from "./userType";
import {
  enrollmentIdParamsSchema,
  getEnrollmentsQuerySchema,
  updateEnrollmentProgressBodySchema,
} from "../validations/enrollmentValidation";

export type EnrollmentIdParams = z.infer<typeof enrollmentIdParamsSchema>;
export type GetEnrollmentsQuery = z.infer<typeof getEnrollmentsQuerySchema>;
export type UpdateEnrollmentProgressBody = z.infer<
  typeof updateEnrollmentProgressBodySchema
>;

export type EnrollmentCourseSummary = Omit<
  CourseType,
  "thumbnailKey" | "videoKey"
> & {
  _id: Types.ObjectId;
  thumbnailUrl: string;
};

export type EnrollmentAggregateItem = Omit<
  EnrollmentListItem,
  "courseDetails"
> & {
  courseDetails: Omit<EnrollmentCourseSummary, "thumbnailUrl"> & {
    thumbnailKey: string;
  };
};

export type EnrollmentListItem = Omit<
  EnrollmentType,
  "student" | "course" | "instructor" | "transaction"
> & {
  _id: Types.ObjectId;
  studentDetails: PublicUser;
  courseDetails: EnrollmentCourseSummary;
  instructorDetails: PublicUser;
  transactionDetails: TransactionType & { _id: Types.ObjectId };
};

// Only the fields this check actually reads — matches the shape left after
// ENROLLMENT_LOOKUP_STAGES' final $project, which drops the raw
// student/instructor ObjectId fields in favor of the joined *Details docs.
export interface EnrollmentAccessSubject {
  studentDetails?: { _id: Types.ObjectId };
  instructorDetails?: { _id: Types.ObjectId };
}
