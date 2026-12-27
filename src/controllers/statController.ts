import { Request, Response } from "express";
import catchAsync from "../utils/catchAsync";
import { getPlatformStatsService } from "../services/statService";
import sendResponse from "../utils/sendResponse";
import { getOrSetCache } from "../utils/redisUtil";
import { PLATFORM_STATS_KEY, STATS_CACHE_GROUP } from "../keys/statKey";
import { CACHE_TTL_SECONDS } from "../constants/globalConstants";

export const getPlatformStats = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const stats = await getOrSetCache(
      STATS_CACHE_GROUP,
      PLATFORM_STATS_KEY,
      CACHE_TTL_SECONDS,
      getPlatformStatsService,
    );

    sendResponse(res, 200, {
      status: "success",
      message: "Platform stats fetched successfully",
      data: stats,
    });
  },
);
