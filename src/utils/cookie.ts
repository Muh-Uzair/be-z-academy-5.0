import { Response } from "express";
import { env } from "../lib/env";
import {
  ACCESS_TOKEN_MAX_AGE_IN_MS,
  REFRESH_TOKEN_MAX_AGE_IN_MS,
} from "../constants/authConstant";

const setAuthCookies = (
  res: Response,
  accessToken: string,
  refreshToken: string,
): void => {
  const isProduction = env.NODE_ENV === "production";

  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    maxAge: ACCESS_TOKEN_MAX_AGE_IN_MS,
  });

  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    maxAge: REFRESH_TOKEN_MAX_AGE_IN_MS,
  });
};

const clearAuthCookies = (res: Response): void => {
  const isProduction = env.NODE_ENV === "production";

  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
  });

  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
  });
};

export { setAuthCookies, clearAuthCookies };
