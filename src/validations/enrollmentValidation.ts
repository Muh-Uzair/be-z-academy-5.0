import { z } from "zod";
import { MAX_PAGE_LIMIT } from "../constants/globalConstants";

export const enrollmentIdParamsSchema = z
  .object({
    id: z.string().min(1, { error: "Enrollment id is required" }),
  })
  .strict();

export const getEnrollmentsQuerySchema = z
  .object({
    student: z.string().trim().min(1).optional(),
    course: z.string().trim().min(1).optional(),
    instructor: z.string().trim().min(1).optional(),
    transaction: z.string().trim().min(1).optional(),
    watchedCompletely: z
      .enum(["true", "false"])
      .transform((val) => val === "true")
      .optional(),
    continueWatching: z
      .enum(["true", "false"])
      .transform((val) => val === "true")
      .optional(),
    certificateIssued: z
      .enum(["true", "false"])
      .transform((val) => val === "true")
      .optional(),
    projection: z.string().trim().min(1).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(10),
    sortBy: z.string().trim().min(1).optional(),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export const updateEnrollmentProgressBodySchema = z
  .object({
    lastPositionInSeconds: z.coerce
      .number()
      .min(0, { error: "lastPositionInSeconds cannot be negative" }),
  })
  .strict();
