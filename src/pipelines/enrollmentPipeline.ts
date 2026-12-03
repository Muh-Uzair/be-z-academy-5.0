import type { PipelineStage } from "mongoose";
import { excludeUserFields } from "../utils/lookupProjections";

export const ENROLLMENT_LOOKUP_STAGES: PipelineStage[] = [
  {
    $lookup: {
      from: "users",
      localField: "student",
      foreignField: "_id",
      as: "studentDetails",
    },
  },
  { $unwind: { path: "$studentDetails", preserveNullAndEmptyArrays: true } },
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
    $lookup: {
      from: "transactions",
      localField: "transaction",
      foreignField: "_id",
      as: "transactionDetails",
    },
  },
  {
    $unwind: { path: "$transactionDetails", preserveNullAndEmptyArrays: true },
  },
  {
    $project: {
      student: 0,
      course: 0,
      instructor: 0,
      transaction: 0,
      ...excludeUserFields("studentDetails"),
      ...excludeUserFields("instructorDetails"),
      "courseDetails.videoKey": 0,
    },
  },
];
