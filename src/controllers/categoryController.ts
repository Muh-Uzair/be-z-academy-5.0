import { Request, Response } from "express";
import catchAsync from "../utils/catchAsync";
import {
  createCategoryService,
  getCategoriesService,
  getTopCategoriesService,
  getCategoryDetailsService,
  updateCategoryService,
  deleteCategoryService,
  getCategoryImageUploadUrlService,
} from "../services/categoryService";
import {
  CategoryIdParams,
  CreateCategoryBody,
  UpdateCategoryBody,
  UploadCategoryImageBody,
  GetCategoriesQuery,
} from "../types/categoryType";
import sendResponse from "../utils/sendResponse";
import { clearCacheGroup, getOrSetCache } from "../utils/redisUtil";
import {
  CATEGORIES_CACHE_GROUP,
  TOP_CATEGORIES_KEY,
  getCategoriesKey,
  getCategoryDetailsKey,
} from "../keys/categoryKey";
import { PUBLIC_COURSES_CACHE_GROUP } from "../keys/courseKey";
import { CACHE_TTL_SECONDS } from "../constants/globalConstants";

export const uploadCategoryImage = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const body = req.validatedBody as UploadCategoryImageBody;

    const { uploadUrl, fields, key } =
      await getCategoryImageUploadUrlService(body);

    sendResponse(res, 200, {
      status: "success",
      message: "Category image upload URL generated successfully",
      data: { uploadUrl, fields, key },
    });
  },
);

export const createCategory = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const body = req.validatedBody as CreateCategoryBody;

    const category = await createCategoryService(body);
    await clearCacheGroup(CATEGORIES_CACHE_GROUP);

    sendResponse(res, 201, {
      status: "success",
      message: "Category created successfully",
      data: { category },
    });
  },
);

export const getCategories = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const query = req.validatedQuery as GetCategoriesQuery;

    const { categories, pagination } = await getOrSetCache(
      CATEGORIES_CACHE_GROUP,
      getCategoriesKey(query),
      CACHE_TTL_SECONDS,
      () => getCategoriesService(query),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Categories fetched successfully",
      data: { categories, pagination },
    });
  },
);

export const getTopCategories = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const categories = await getOrSetCache(
      CATEGORIES_CACHE_GROUP,
      TOP_CATEGORIES_KEY,
      CACHE_TTL_SECONDS,
      getTopCategoriesService,
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Top categories fetched successfully",
      data: { categories },
    });
  },
);

export const getCategoryDetails = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as CategoryIdParams;

    const category = await getOrSetCache(
      CATEGORIES_CACHE_GROUP,
      getCategoryDetailsKey(id),
      CACHE_TTL_SECONDS,
      () => getCategoryDetailsService(id),
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Category details fetched successfully",
      data: { category },
    });
  },
);

export const updateCategory = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as CategoryIdParams;
    const body = req.validatedBody as UpdateCategoryBody;

    const category = await updateCategoryService(id, body);
    // Public courses include their category details
    await Promise.all([
      clearCacheGroup(PUBLIC_COURSES_CACHE_GROUP),
      clearCacheGroup(CATEGORIES_CACHE_GROUP),
    ]);

    sendResponse(res, 200, {
      status: "success",
      message: "Category updated successfully",
      data: { category },
    });
  },
);

export const deleteCategory = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const { id } = req.validatedParams as CategoryIdParams;

    await deleteCategoryService(id);
    await clearCacheGroup(CATEGORIES_CACHE_GROUP);

    sendResponse(res, 200, {
      status: "success",
      message: "Category deleted successfully",
      data: null,
    });
  },
);
