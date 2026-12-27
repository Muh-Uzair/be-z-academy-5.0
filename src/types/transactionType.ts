import { z } from "zod";
import type { Types } from "mongoose";
import type { CourseType } from "../models/courseModel";
import type { TransactionType as TransactionModelType } from "../models/transactionModel";
import type { PublicUser } from "./userType";
import {
  transactionIdParamsSchema,
  getTransactionsQuerySchema,
} from "../validations/transactionValidation";

export type TransactionIdParams = z.infer<typeof transactionIdParamsSchema>;
export type GetTransactionsQuery = z.infer<typeof getTransactionsQuerySchema>;

export type TransactionCourseSummary = Omit<
  CourseType,
  "thumbnailKey" | "videoKey"
> & {
  _id: Types.ObjectId;
};

export type TransactionListItem = Omit<
  TransactionModelType,
  "student" | "course" | "instructor" | "courseDetails"
> & {
  _id: Types.ObjectId;
  studentDetails: PublicUser;
  courseDetails: TransactionCourseSummary;
  instructorDetails: PublicUser;
};

// Only the fields this check actually reads — matches the shape left after
// TRANSACTION_LOOKUP_STAGES' final $project, which drops the raw
// student/instructor ObjectId fields in favor of the joined *Details docs.
export interface TransactionAccessSubject {
  studentDetails?: { _id: Types.ObjectId };
  instructorDetails?: { _id: Types.ObjectId };
}
