import type { PipelineStage } from "mongoose";
import {
  excludeCourseInternalFields,
  excludeUserFields,
} from "../utils/lookupProjections";

export const TRANSACTION_LOOKUP_STAGES: PipelineStage[] = [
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
      as: "lookedUpCourse",
    },
  },
  { $unwind: { path: "$lookedUpCourse", preserveNullAndEmptyArrays: true } },
  {
    $addFields: {
      courseDetails: {
        $cond: {
          if: { $eq: ["$isCourseDeleted", true] },
          then: "$courseDetails",
          else: { $ifNull: ["$lookedUpCourse", "$courseDetails"] },
        },
      },
    },
  },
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
      student: 0,
      course: 0,
      instructor: 0,
      lookedUpCourse: 0,
      ...excludeUserFields("studentDetails"),
      ...excludeUserFields("instructorDetails"),
      ...excludeCourseInternalFields("courseDetails"),
    },
  },
];
