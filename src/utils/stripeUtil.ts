import Stripe from "stripe";
import { stripe } from "../lib/stripe";
import { STRIPE_CANCEL_BATCH_SIZE } from "../constants/stripeConstant";
import CourseModel from "../models/courseModel";
import EnrollmentModel from "../models/enrollmentModel";
import ReviewModel from "../models/reviewModel";
import TransactionModel from "../models/transactionModel";
import AppError from "./appError";
import { recalculateCourseRatingStats } from "./courseUtil";
import type { RefundTransaction } from "../types/stripeType";

// Makes sure a PaymentIntent can never be paid. Throws if it already was, or if
// Stripe can't confirm that it is cancelled.
const cancelPaymentIntent = async (paymentIntentId: string): Promise<void> => {
  try {
    await stripe.paymentIntents.cancel(paymentIntentId);
    return;
  } catch (cancelError) {
    // Stripe also refuses when it is already cancelled, so check its real status
    let status: Stripe.PaymentIntent.Status;

    try {
      ({ status } = await stripe.paymentIntents.retrieve(paymentIntentId));
    } catch (retrieveError) {
      // It doesn't exist on Stripe, so nobody can pay it
      if (
        retrieveError instanceof Stripe.errors.StripeInvalidRequestError &&
        retrieveError.code === "resource_missing"
      ) {
        return;
      }

      console.error(
        `Failed to check PaymentIntent ${paymentIntentId}:`,
        retrieveError,
      );
      throw new AppError(
        502,
        "Unable to cancel the course's unfinished payments. Please try again later",
      );
    }

    if (status === "canceled") {
      return;
    }

    if (status === "processing" || status === "succeeded") {
      throw new AppError(
        400,
        "Cannot delete course because it has pending payments",
      );
    }

    console.error(
      `Failed to cancel PaymentIntent ${paymentIntentId}:`,
      cancelError,
    );
    throw new AppError(
      502,
      "Unable to cancel the course's unfinished payments. Please try again later",
    );
  }
};

// Cancels the matching payments that a student could still complete. "failed"
// is included because a declined card can be retried on the same PaymentIntent.
export const cancelUnfinishedPayments = async (
  filter: Record<string, unknown>,
): Promise<void> => {
  const transactions = await TransactionModel.find({
    ...filter,
    paymentStatus: { $in: ["pending", "failed"] },
  }).select("transactionId");

  for (let i = 0; i < transactions.length; i += STRIPE_CANCEL_BATCH_SIZE) {
    await Promise.all(
      transactions
        .slice(i, i + STRIPE_CANCEL_BATCH_SIZE)
        .map(async ({ _id, transactionId }) => {
          await cancelPaymentIntent(transactionId);
          await TransactionModel.updateOne(
            { _id, paymentStatus: "pending" },
            { $set: { paymentStatus: "failed" } },
          );
        }),
    );
  }
};

// Shared by the refund API and the charge.refunded webhook
export const processRefundCleanup = async (
  transaction: RefundTransaction,
): Promise<void> => {
  // Step 1: Atomically mark the transaction as refunded. The refund API and the
  // charge.refunded webhook can run this at the same time, and the transaction
  // passed in may be outdated, so the database decides which one continues.
  const { modifiedCount } = await TransactionModel.updateOne(
    { _id: transaction._id, paymentStatus: { $ne: "refunded" } },
    { $set: { paymentStatus: "refunded" } },
  );

  // Step 2: Nothing was updated, so the other caller is already handling it
  if (modifiedCount === 0) {
    console.log(
      `Transaction ${transaction.transactionId ?? transaction._id} already marked as refunded. Skipping.`,
    );
    return;
  }

  // Step 3: Delete the enrollment so the student loses access to the course immediately
  await EnrollmentModel.deleteOne({
    student: transaction.student,
    course: transaction.course,
  });

  // Step 4: Keep the course's aggregate stats in sync
  await CourseModel.updateOne(
    { _id: transaction.course },
    {
      $inc: {
        totalStudentsEnrolled: -1,
        totalRevenueInstructor: -transaction.instructorRevenue,
        totalRevenueAdmin: -transaction.adminCommission,
      },
    },
  );

  // Step 5: Delete any review the student left on this course, and keep rating stats in sync
  const deletedReview = await ReviewModel.findOneAndDelete({
    reviewBy: transaction.student,
    course: transaction.course,
  });

  if (deletedReview && transaction.course) {
    await recalculateCourseRatingStats(transaction.course.toString());
  }

  console.log(
    `Refund processed successfully. Transaction ${transaction.transactionId ?? transaction._id} marked as refunded, enrollment removed, and review cleaned up.`,
  );
};
