import { z } from "zod";
import { cardIdParamsSchema } from "../validations/cardValidation";

export type CardIdParams = z.infer<typeof cardIdParamsSchema>;
