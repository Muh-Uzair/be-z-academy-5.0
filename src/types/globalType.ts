export type ValidationSource = "body" | "query" | "params";

export interface ApiResponse {
  status: "success" | "fail" | "error";
  message: string;
  data: unknown;
}

// The query fields APIFeatures understands
export interface BaseListQuery {
  search?: string;
  projection?: string;
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}
