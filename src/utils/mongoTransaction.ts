import mongoose, { type ClientSession } from "mongoose";
import AppError from "./appError";

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export const withMongoTransaction = async <T>(
  operation: (
    session: ClientSession,
    setStep: (step: string) => void,
  ) => Promise<T>,
): Promise<T> => {
  let session: ClientSession | undefined;
  let currentStep = "starting the database transaction";

  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const result = await operation(session, (step) => {
      currentStep = step;
    });

    currentStep = "committing the database transaction";
    await session.commitTransaction();

    return result;
  } catch (error) {
    let rollbackFailure: string | undefined;

    if (session?.inTransaction()) {
      try {
        await session.abortTransaction();
      } catch (rollbackError) {
        rollbackFailure = getErrorMessage(rollbackError);
      }
    }

    if (error instanceof AppError && !rollbackFailure) {
      if (error.statusCode === 502) {
        throw new AppError(
          502,
          `Transaction failed during ${currentStep}: ${error.message}`,
          error.data,
        );
      }

      throw error;
    }

    const rollbackMessage = rollbackFailure
      ? `; rollback also failed: ${rollbackFailure}`
      : "";
    const mongoError = error as {
      code?: number;
      keyValue?: Record<string, unknown>;
    };

    if (mongoError.code === 11000 && !rollbackFailure) {
      const [field, value] = Object.entries(mongoError.keyValue ?? {})[0] ?? [];
      const reason = field
        ? `"${value}" already exists. Please use a different ${field}`
        : "A record with a duplicate value already exists";

      throw new AppError(
        400,
        `Transaction failed during ${currentStep}: ${reason}`,
      );
    }

    throw new AppError(
      500,
      `Transaction failed during ${currentStep}: ${getErrorMessage(error)}${rollbackMessage}`,
    );
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};
