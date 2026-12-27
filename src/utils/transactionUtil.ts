import AppError from "./appError";
import { Role } from "../models/userModel";
import { formatUserAvatarUrl } from "./userUtil";
import type {
  TransactionAccessSubject,
  TransactionListItem,
} from "../types/transactionType";

export const verifyTransactionAccessOrThrow = (
  transaction: TransactionAccessSubject,
  user: { id: string; role: Role },
): void => {
  if (
    user.role === Role.Instructor &&
    transaction.instructorDetails?._id?.toString() !== user.id
  ) {
    throw new AppError(
      403,
      "You do not have permission to access this transaction",
    );
  }

  if (
    user.role === Role.Student &&
    transaction.studentDetails?._id?.toString() !== user.id
  ) {
    throw new AppError(
      403,
      "You do not have permission to access this transaction",
    );
  }
};

export const formatTransactionUsers = (
  transaction: TransactionListItem,
): TransactionListItem => {
  const formatted = { ...transaction };
  if (formatted.studentDetails) {
    formatted.studentDetails = formatUserAvatarUrl(formatted.studentDetails);
  }
  if (formatted.instructorDetails) {
    formatted.instructorDetails = formatUserAvatarUrl(formatted.instructorDetails);
  }
  return formatted;
};
