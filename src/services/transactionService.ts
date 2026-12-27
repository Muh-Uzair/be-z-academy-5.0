import { PipelineStage, Types } from "mongoose";
import TransactionModel from "../models/transactionModel";
import { Role } from "../models/userModel";
import AppError from "../utils/appError";
import APIFeatures from "../utils/apiFeatures";
import {
  GetTransactionsQuery,
  TransactionListItem,
} from "../types/transactionType";
import { Pagination } from "../response-types/userResponseTypes";
import {
  formatTransactionUsers,
  verifyTransactionAccessOrThrow,
} from "../utils/transactionUtil";
import { TRANSACTION_LOOKUP_STAGES } from "../pipelines/transactionPipeline";

// FUNCTION
export const getTransactionsService = async (
  query: GetTransactionsQuery,
  user: { id: string; role: Role },
): Promise<{ transactions: TransactionListItem[]; pagination: Pagination }> => {
  // Step 1: Cast the reference id filters to ObjectId, targeting the raw
  // field names so MongoDB can use indexes before any lookups occur.
  const filterQuery = {
    ...query,
    student: query.student ? new Types.ObjectId(query.student) : undefined,
    course: query.course ? new Types.ObjectId(query.course) : undefined,
    instructor: query.instructor
      ? new Types.ObjectId(query.instructor)
      : undefined,
  };

  // Step 2: Scope results by role - admins see everything, instructors see
  // their own courses' transactions, students see only their own.
  const basePipeline: PipelineStage[] = [];

  if (user.role === Role.Instructor) {
    basePipeline.push({
      $match: { instructor: new Types.ObjectId(user.id) },
    });
  } else if (user.role === Role.Student) {
    basePipeline.push({ $match: { student: new Types.ObjectId(user.id) } });
  }

  // Step 3: Layer the query-driven filter, search, sort, lookup, projection, and pagination stages.
  // By calling .join() AFTER .filter() and .search(), MongoDB's optimizer can use
  // indexes to dramatically reduce the dataset before performing expensive joins.
  const { data, pagination } = await new APIFeatures(
    TransactionModel,
    filterQuery,
    basePipeline,
  )
    .filter(["student", "course", "instructor", "paymentStatus"])
    .search(["transactionId"])
    .sort()
    .addStages(TRANSACTION_LOOKUP_STAGES)
    .projection()
    .paginate()
    .exec();

  // The pipeline's $lookup/$project stages reshape each document into
  // TransactionListItem, which APIFeatures' generic Model<TransactionType>
  // can't express — cast once at this boundary.
  const transactions = (data as unknown as TransactionListItem[]).map(
    formatTransactionUsers,
  );

  return {
    transactions,
    pagination,
  };
};

// FUNCTION
export const getTransactionDetailsService = async (
  id: string,
  user: { id: string; role: Role },
): Promise<TransactionListItem> => {
  // Step 1: Fetch the transaction with every reference joined in place
  const pipeline: PipelineStage[] = [
    { $match: { _id: new Types.ObjectId(id) } },
    ...TRANSACTION_LOOKUP_STAGES,
  ];

  const [transaction] = (await TransactionModel.aggregate(
    pipeline,
  )) as TransactionListItem[];

  if (!transaction) {
    throw new AppError(404, "Transaction not found");
  }

  // Step 2: Enforce ownership for non-admins
  verifyTransactionAccessOrThrow(transaction, user);

  return formatTransactionUsers(transaction);
};
