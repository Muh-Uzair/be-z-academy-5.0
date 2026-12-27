import type { Types } from "mongoose";

export interface StripeOnboardingLink {
  url: string;
}

export interface RefundTransaction {
  _id: Types.ObjectId;
  transactionId?: string;
  student: Types.ObjectId;
  // Null once the course has been deleted
  course: Types.ObjectId | null;
  instructorRevenue: number;
  adminCommission: number;
  paymentStatus?: string;
}
