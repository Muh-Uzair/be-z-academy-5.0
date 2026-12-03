import { stripe } from "../lib/stripe";
import UserModel, { Role } from "../models/userModel";
import AppError from "./appError";

export const getOrCreateStripeCustomer = async (
  studentId: string,
): Promise<string> => {
  const student = await UserModel.findOne({
    _id: studentId,
    role: Role.Student,
  });

  if (!student) {
    throw new AppError(404, "Student not found");
  }

  if (student.stripeCustomerId) {
    return student.stripeCustomerId;
  }

  const customer = await stripe.customers.create({
    email: student.email,
    name: student.fullName,
    metadata: {
      userId: student._id.toString(),
    },
  });

  student.stripeCustomerId = customer.id;
  await student.save();

  return customer.id;
};
