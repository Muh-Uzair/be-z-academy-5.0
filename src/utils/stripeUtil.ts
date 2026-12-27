import CourseModel from "../models/courseModel";
import EnrollmentModel from "../models/enrollmentModel";
import ReviewModel from "../models/reviewModel";
import TransactionModel from "../models/transactionModel";
import { recalculateCourseRatingStats } from "./courseUtil";
import type { RefundTransaction } from "../types/stripeType";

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

  if (deletedReview) {
    await recalculateCourseRatingStats(transaction.course.toString());
  }

  console.log(
    `Refund processed successfully. Transaction ${transaction.transactionId ?? transaction._id} marked as refunded, enrollment removed, and review cleaned up.`,
  );
};
