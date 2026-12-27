import { Request, Response } from "express";
import Stripe from "stripe";
import { stripe } from "../lib/stripe";
import { env } from "../lib/env";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/appError";
import { getErrorMessage } from "../utils/errorUtil";
import sendResponse from "../utils/sendResponse";
import {
  handleAccountUpdatedEventService,
  handlePaymentIntentSucceededService,
  handlePaymentIntentFailedService,
  handleChargeRefundedService,
} from "../services/stripeService";
import { clearCacheGroups } from "../utils/redisUtil";
import { PUBLIC_COURSES_CACHE_GROUP } from "../keys/courseKey";
import { PUBLIC_REVIEWS_CACHE_GROUP } from "../keys/reviewKey";
import { STATS_CACHE_GROUP } from "../keys/statKey";
import {
  getInstructorDashboardCacheGroup,
  getStudentDashboardCacheGroup,
} from "../keys/dashboardKey";

// A payment or refund changes the same caches. The metadata is set when the
// PaymentIntent is created, and Stripe copies it to the charge.
const clearPurchaseCaches = async ({
  studentId,
  instructorId,
}: Stripe.Metadata): Promise<void> => {
  await clearCacheGroups([
    PUBLIC_COURSES_CACHE_GROUP,
    PUBLIC_REVIEWS_CACHE_GROUP,
    STATS_CACHE_GROUP,
    getStudentDashboardCacheGroup(studentId),
    getInstructorDashboardCacheGroup(instructorId),
  ]);
};

export const handleStripeWebhook = catchAsync(
  async (req: Request, res: Response): Promise<void> => {
    const signature = req.headers["stripe-signature"];

    if (!signature) {
      throw new AppError(400, "Missing Stripe signature header");
    }

    let event: Stripe.Event;

    try {
      // First try verifying with the primary account secret (handles payments)
      event = stripe.webhooks.constructEvent(
        req.body,
        signature,
        env.STRIPE_WEBHOOK_SECRET,
      );
    } catch (err) {
      // If that fails, try verifying with the connected account secret (handles instructor onboarding)
      if (env.STRIPE_CONNECT_WEBHOOK_SECRET) {
        try {
          event = stripe.webhooks.constructEvent(
            req.body,
            signature,
            env.STRIPE_CONNECT_WEBHOOK_SECRET,
          );
        } catch (connectErr) {
          console.error(
            "Stripe webhook signature verification failed for both secrets:",
            getErrorMessage(err),
            "|",
            getErrorMessage(connectErr),
          );
          throw new AppError(400, "Invalid Stripe webhook signature");
        }
      } else {
        console.error(
          "Stripe webhook signature verification failed (no connect secret configured):",
          getErrorMessage(err),
        );
        throw new AppError(400, "Invalid Stripe webhook signature");
      }
    }

    console.log("Stripe webhook event received:", event.type);

    // Instructor's Stripe Connect onboarding status changed (e.g. payouts/charges enabled)
    if (event.type === "account.updated") {
      const account = event.data.object as Stripe.Account;
      console.log("Account updated:", account.id);
      await handleAccountUpdatedEventService(account);
    }
    // A course purchase payment completed successfully
    else if (event.type === "payment_intent.succeeded") {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      console.log("Payment intent succeeded:", paymentIntent.id);
      await handlePaymentIntentSucceededService(paymentIntent);
      await clearPurchaseCaches(paymentIntent.metadata);
    }
    // A course purchase payment attempt failed (e.g. card declined)
    else if (event.type === "payment_intent.payment_failed") {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      console.log("Payment intent failed:", paymentIntent.id);
      await handlePaymentIntentFailedService(paymentIntent);
      await clearCacheGroups([
        getStudentDashboardCacheGroup(paymentIntent.metadata.studentId),
      ]);
    }
    // A previously successful charge was refunded
    else if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;
      console.log("Charge refunded:", charge.id);
      await handleChargeRefundedService(charge);
      await clearPurchaseCaches(charge.metadata);
    }
    // Any other Stripe event type we don't act on
    else {
      console.log("Unhandled Stripe webhook event type:", event.type);
    }

    sendResponse(res, 200, {
      status: "success",
      message: "Webhook event received",
      data: { received: true },
    });
  },
);
