import type { PipelineStage } from "mongoose";

export const TOP_CATEGORIES_PIPELINE: PipelineStage[] = [
  {
    $lookup: {
      from: "courses",
      localField: "_id",
      foreignField: "category",
      as: "categoryCourses",
    },
  },
  {
    $addFields: {
      courseCount: { $size: "$categoryCourses" },
    },
  },
  {
    $sort: { courseCount: -1, createdAt: -1 },
  },
  {
    $limit: 4,
  },
  {
    $project: {
      categoryCourses: 0,
      __v: 0,
    },
  },
];
