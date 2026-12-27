import type { PipelineStage } from "mongoose";
import { USER_PUBLIC_PROJECTION } from "../constants/userConstant";

export const USER_LIST_PROJECTION: PipelineStage.Project = {
  $project: USER_PUBLIC_PROJECTION.split(" ").reduce<Record<string, 1>>(
    (project, field) => ({ ...project, [field]: 1 }),
    {},
  ),
};
