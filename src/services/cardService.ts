import { stripe } from "../lib/stripe";
import UserModel, { Role } from "../models/userModel";
import AppError from "../utils/appError";
import { SavedCard } from "../response-types/cardResponseTypes";
import {
  formatSavedCards,
  getOrCreateStripeCustomer,
  getPaymentMethodForCustomerOrThrow,
  getStudentStripeCustomerIdOrThrow,
} from "../utils/cardUtil";

// FUNCTION
export const getSavedCardsService = async (
  studentId: string,
): Promise<{ cards: SavedCard[] }> => {
  const student = await UserModel.findOne({
    _id: studentId,
    role: Role.Student,
  });

  if (!student) {
    throw new AppError(404, "Student not found");
  }

  if (!student.stripeCustomerId) {
    return { cards: [] };
  }

  const customer = await stripe.customers.retrieve(student.stripeCustomerId);

  if (customer.deleted) {
    return { cards: [] };
  }

  let defaultPaymentMethodId =
    customer.invoice_settings?.default_payment_method as string | null;

  const paymentMethods = await stripe.paymentMethods.list({
    customer: student.stripeCustomerId,
    type: "card",
  });

  // If there are cards but no default is set in Stripe, promote the first card to default
  if (!defaultPaymentMethodId && paymentMethods.data.length > 0) {
    defaultPaymentMethodId = paymentMethods.data[0].id;
    await stripe.customers.update(student.stripeCustomerId, {
      invoice_settings: {
        default_payment_method: defaultPaymentMethodId,
      },
    });
  }

  const cards = formatSavedCards(paymentMethods.data, defaultPaymentMethodId);

  return { cards };
};

// FUNCTION
export const createCardSetupIntentService = async (
  studentId: string,
): Promise<{ clientSecret: string | null }> => {
  const stripeCustomerId = await getOrCreateStripeCustomer(studentId);

  const setupIntent = await stripe.setupIntents.create({
    customer: stripeCustomerId,
    payment_method_types: ["card"],
    usage: "off_session",
    metadata: {
      studentId,
    },
  });

  return {
    clientSecret: setupIntent.client_secret,
  };
};

// FUNCTION
export const setDefaultCardService = async (
  studentId: string,
  cardId: string,
): Promise<void> => {
  const customerId = await getStudentStripeCustomerIdOrThrow(studentId);
  await getPaymentMethodForCustomerOrThrow(cardId, customerId, "modify");

  await stripe.customers.update(customerId, {
    invoice_settings: {
      default_payment_method: cardId,
    },
  });
};

// FUNCTION
export const deleteSavedCardService = async (
  studentId: string,
  cardId: string,
): Promise<void> => {
  const customerId = await getStudentStripeCustomerIdOrThrow(studentId);
  await getPaymentMethodForCustomerOrThrow(cardId, customerId, "delete");

  await stripe.paymentMethods.detach(cardId);

  // If the deleted card was the default, promote the first remaining card to default
  const customer = await stripe.customers.retrieve(customerId);

  if (
    !customer.deleted &&
    customer.invoice_settings?.default_payment_method === cardId
  ) {
    const remaining = await stripe.paymentMethods.list({
      customer: customerId,
      type: "card",
    });

    const newDefaultId = remaining.data[0]?.id;
    if (newDefaultId) {
      await stripe.customers.update(customerId, {
        invoice_settings: {
          default_payment_method: newDefaultId,
        },
      });
    }
  }
};
