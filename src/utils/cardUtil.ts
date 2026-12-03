import type Stripe from "stripe";
import { stripe } from "../lib/stripe";
import UserModel, { Role } from "../models/userModel";
import AppError from "./appError";
import type { SavedCard } from "../response-types/cardResponseTypes";

export const formatSavedCards = (
  paymentMethods: Stripe.PaymentMethod[],
  defaultPaymentMethodId: string | null,
): SavedCard[] =>
  paymentMethods.map((pm) => ({
    id: pm.id,
    brand: pm.card?.brand || "unknown",
    last4: pm.card?.last4 || "0000",
    expMonth: pm.card?.exp_month || 0,
    expYear: pm.card?.exp_year || 0,
    isDefault: pm.id === defaultPaymentMethodId,
    cardholderName: pm.billing_details?.name || null,
    funding: pm.card?.funding || null,
    country: pm.card?.country || null,
    createdAt: new Date(pm.created * 1000).toISOString(),
  }));

export const getStudentStripeCustomerIdOrThrow = async (
  studentId: string,
): Promise<string> => {
  const student = await UserModel.findOne({
    _id: studentId,
    role: Role.Student,
  });

  if (!student || !student.stripeCustomerId) {
    throw new AppError(404, "Student payment profile not found");
  }

  return student.stripeCustomerId;
};

export const getPaymentMethodForCustomerOrThrow = async (
  cardId: string,
  customerId: string,
  action: "modify" | "delete",
): Promise<Stripe.PaymentMethod> => {
  let paymentMethod: Stripe.PaymentMethod;
  try {
    paymentMethod = await stripe.paymentMethods.retrieve(cardId);
  } catch {
    throw new AppError(404, "Payment card not found");
  }

  if (paymentMethod.customer !== customerId) {
    throw new AppError(
      403,
      `You do not have permission to ${action} this card`,
    );
  }

  return paymentMethod;
};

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
