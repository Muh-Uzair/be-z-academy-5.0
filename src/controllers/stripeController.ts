import { Request, Response } from "express";
import Stripe from "stripe";
import { stripe } from "../lib/stripe";
import { env } from "../lib/env";
import catchAsync from "../utils/catchAsync";
import AppError from "../utils/appError";
import sendResponse from "../utils/sendResponse";
import {
  handleAccountUpdatedEventService,
  handlePaymentIntentSucceededService,
  handlePaymentIntentFailedService,
  handleChargeRefundedService,
} from "../services/stripeService";
import { clearCacheGroup } from "../utils/redisUtil";
import { PUBLIC_COURSES_CACHE_GROUP } from "../keys/courseKey";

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
    } catch (err: any) {
      // If that fails, try verifying with the connected account secret (handles instructor onboarding)
      if (env.STRIPE_CONNECT_WEBHOOK_SECRET) {
        try {
          event = stripe.webhooks.constructEvent(
            req.body,
            signature,
            env.STRIPE_CONNECT_WEBHOOK_SECRET,
          );
        } catch (connectErr: any) {
          console.error(
            "Stripe webhook signature verification failed for both secrets:",
            err.message,
            "|",
            connectErr.message,
          );
          throw new AppError(400, "Invalid Stripe webhook signature");
        }
      } else {
        console.error(
          "Stripe webhook signature verification failed (no connect secret configured):",
          err.message,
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
      await clearCacheGroup(PUBLIC_COURSES_CACHE_GROUP);
    }
    // A course purchase payment attempt failed (e.g. card declined)
    else if (event.type === "payment_intent.payment_failed") {
      const paymentIntent = event.data.object as Stripe.PaymentIntent;
      console.log("Payment intent failed:", paymentIntent.id);
      await handlePaymentIntentFailedService(paymentIntent);
    }
    // A previously successful charge was refunded
    else if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;
      console.log("Charge refunded:", charge.id);
      await handleChargeRefundedService(charge);
      await clearCacheGroup(PUBLIC_COURSES_CACHE_GROUP);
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
