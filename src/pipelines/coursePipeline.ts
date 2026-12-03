import type { PipelineStage } from "mongoose";
import {
  excludeCategoryInternalFields,
  excludeUserFields,
} from "../utils/lookupProjections";

export const COURSE_LOOKUP_STAGES: PipelineStage[] = [
  {
    $lookup: {
      from: "users",
      localField: "instructor",
      foreignField: "_id",
      as: "instructorDetails",
    },
  },
  {
    $unwind: {
      path: "$instructorDetails",
      preserveNullAndEmptyArrays: true,
    },
  },
  {
    $lookup: {
      from: "categories",
      localField: "category",
      foreignField: "_id",
      as: "categoryDetails",
    },
  },
  {
    $unwind: {
      path: "$categoryDetails",
      preserveNullAndEmptyArrays: true,
    },
  },
  {
    $project: {
      instructor: 0,
      category: 0,
      ...excludeUserFields("instructorDetails"),
      ...excludeCategoryInternalFields("categoryDetails"),
    },
  },
];

export const PUBLIC_COURSE_EXCLUDE_STAGE: PipelineStage = {
  $project: {
    totalRevenueInstructor: 0,
    totalRevenueAdmin: 0,
    verificationRejectionReason: 0,
    lastVerificationRejectedAt: 0,
  },
};

export const PUBLIC_VERIFIED_COURSE_MATCH_STAGE: PipelineStage.Match = {
  $match: {
    isVerified: true,
    verificationRejectionReason: null,
  },
};