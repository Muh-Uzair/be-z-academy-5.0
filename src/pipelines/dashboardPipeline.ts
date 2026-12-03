import type { PipelineStage } from "mongoose";
import type { DashboardPeriod } from "../types/dashboardType";

export const createPaidTransactionsTotalPipeline = (
  startDate: Date,
  amountField: "amountPaid" | "adminCommission" | "instructorRevenue",
  instructorId?: import("mongoose").Types.ObjectId,
): PipelineStage[] => [
  {
    $match: {
      ...(instructorId ? { instructor: instructorId } : {}),
      paymentStatus: "paid",
      amountPaidAt: { $gte: startDate },
    },
  },
  {
    $group: { _id: null, total: { $sum: `$${amountField}` } },
  },
];

export const createTimeSeriesPipeline = (
  period: DashboardPeriod,
  dateField: string,
  startDate: Date,
  resultField: "count" | "total",
  match: Record<string, unknown> = {},
  valueField?: string,
): PipelineStage[] => {
  const datePath = `$${dateField}`;
  const groupId =
    period === "week"
      ? { $dayOfWeek: datePath }
      : period === "month"
        ? {
            $switch: {
              branches: [
                {
                  case: { $lte: [{ $dayOfMonth: datePath }, 7] },
                  then: 1,
                },
                {
                  case: { $lte: [{ $dayOfMonth: datePath }, 14] },
                  then: 2,
                },
                {
                  case: { $lte: [{ $dayOfMonth: datePath }, 21] },
                  then: 3,
                },
              ],
              default: 4,
            },
          }
        : { $month: datePath };

  return [
    {
      $match: {
        ...match,
        [dateField]: { $gte: startDate },
      },
    },
    {
      $group: {
        _id: groupId,
        [resultField]: { $sum: valueField ? `$${valueField}` : 1 },
      },
    },
  ];
};
