export interface StripeOnboardingLink {
  url: string;
}

export interface RefundTransaction {
  _id: any;
  transactionId?: string;
  student: any;
  course: any;
  instructorRevenue: number;
  adminCommission: number;
  paymentStatus?: string;
}
