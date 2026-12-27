// This file is intentionally framework-independent. Copy it directly into a
// frontend project; it has no backend imports and represents JSON values only.

import { SuccessApiResponse, ApiErrorResponse } from "./authResponseTypes";

// API 1: GET /api/v1/stats
// Response: { status, message, data: { totalStudents, totalCourses } }
export interface GetPlatformStatsResponseData {
  totalStudents: number;
  totalCourses: number;
}

export type GetPlatformStatsResponse =
  | SuccessApiResponse<
      GetPlatformStatsResponseData,
      "Platform stats fetched successfully"
    >
  | ApiErrorResponse;
