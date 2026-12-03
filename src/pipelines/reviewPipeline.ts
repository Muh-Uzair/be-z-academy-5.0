import type { PipelineStage } from "mongoose";
import {
  excludeCourseInternalFields,
  excludeUserFields,
} from "../utils/lookupProjections";

export const REVIEW_LOOKUP_STAGES: PipelineStage[] = [
  {
    $lookup: {
      from: "users",
      localField: "reviewBy",
      foreignField: "_id",
      as: "reviewByDetails",
    },
  },
  { $unwind: { path: "$reviewByDetails", preserveNullAndEmptyArrays: true } },
  {
    $lookup: {
      from: "courses",
      localField: "course",
      foreignField: "_id",
      as: "courseDetails",
    },
  },
  { $unwind: { path: "$courseDetails", preserveNullAndEmptyArrays: true } },
  {
    $lookup: {
      from: "users",
      localField: "instructor",
      foreignField: "_id",
      as: "instructorDetails",
    },
  },
  { $unwind: { path: "$instructorDetails", preserveNullAndEmptyArrays: true } },
  {
    $project: {
      reviewBy: 0,
      course: 0,
      instructor: 0,
      ...excludeUserFields("reviewByDetails"),
      ...excludeUserFields("instructorDetails"),
      ...excludeCourseInternalFields("courseDetails"),
    },
  },
];

export const PUBLIC_REVIEW_EXCLUDE_STAGE: PipelineStage = {
  $project: {
    "reviewByDetails.email": 0,
    "instructorDetails.email": 0,
    "courseDetails.totalRevenueInstructor": 0,
    "courseDetails.totalRevenueAdmin": 0,
    "courseDetails.verificationRejectionReason": 0,
    "courseDetails.lastVerificationRejectedAt": 0,
  },
};
