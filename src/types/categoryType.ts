import { z } from "zod";
import type { HydratedDocument, Types } from "mongoose";
import type { CategoryType as CategoryModelType } from "../models/categoryModel";
import {
  categoryIdParamsSchema,
  createCategorySchema,
  updateCategorySchema,
  uploadCategoryImageSchema,
  getCategoriesQuerySchema,
} from "../validations/categoryValidation";

export type CategoryIdParams = z.infer<typeof categoryIdParamsSchema>;
export type CreateCategoryBody = z.infer<typeof createCategorySchema>;
export type UpdateCategoryBody = z.infer<typeof updateCategorySchema>;
export type UploadCategoryImageBody = z.infer<
  typeof uploadCategoryImageSchema
>;
export type GetCategoriesQuery = z.infer<typeof getCategoriesQuerySchema>;

export type CategoryDocument = HydratedDocument<
  CategoryModelType,
  { imageUrl: string | null }
>;

export type CategoryWithImageUrl = Omit<CategoryModelType, "imageKey"> & {
  _id: Types.ObjectId;
  imageUrl: string;
};

export type CategoryWithImageKey = CategoryModelType & {
  _id: Types.ObjectId;
};

export type TopCategoryWithImageKey = CategoryWithImageKey & {
  courseCount: number;
};

export type TopCategoryWithImageUrl = CategoryWithImageUrl & {
  courseCount: number;
};
