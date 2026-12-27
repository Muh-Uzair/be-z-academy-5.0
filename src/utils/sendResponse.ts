import { Response } from "express";
import type { ApiResponse } from "../types/globalType";

const sendResponse = (
  res: Response,
  statusCode: number,
  body: ApiResponse,
): void => {
  res.status(statusCode).json(body);
};

export default sendResponse;
