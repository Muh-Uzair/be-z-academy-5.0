import { HydratedDocument, PipelineStage, type ClientSession } from "mongoose";
import { randomUUID } from "crypto";
import UserModel, { Role, UserType } from "../models/userModel";
import AppError from "../utils/appError";
import { verifyUserViewAccessOrThrow } from "../utils/userUtil";
import { sendVerificationStatusEmail } from "../utils/email";
import { PROFILE_UPDATABLE_FIELDS } from "../constants/userConstant";
import APIFeatures from "../utils/apiFeatures";
import { Pagination } from "../utils/sendResponse";
import { Types } from "mongoose";
import EnrollmentModel from "../models/enrollmentModel";
import {
  GetInstructorsQuery,
  GetStudentsQuery,
  UpdateUserVerificationBody,
  UpdateProfileBody,
  UploadAvatarBody,
} from "../types/userType";
import {
  buildS3ObjectKey,
  getPresignedPostUrlService,
  deleteS3ObjectService,
  getPublicS3Url,
} from "./s3Service";
import {
  USER_AVATAR_S3_FOLDER,
  USER_MAX_AVATAR_SIZE_IN_BYTES,
} from "../constants/userConstant";
import { withMongoTransaction } from "../utils/mongoTransaction";

// Projection used for both the current-user response and the instructor
// list, so no endpoint ever exposes password/otp/stripe internals by default.
const USER_PUBLIC_PROJECTION =
  "_id fullName email role avatarKey bio highestEducation yearsOfExperience isVerified createdAt updatedAt";

// Same fields as USER_PUBLIC_PROJECTION, shaped as a $project stage. Applied
// as the aggregation's default field list; a caller-supplied `projection`
// query param can only narrow further, never re-add excluded fields.
const USER_LIST_PROJECTION: PipelineStage.Project = {
  $project: USER_PUBLIC_PROJECTION.split(" ").reduce<Record<string, 1>>(
    (project, field) => ({ ...project, [field]: 1 }),
    {},
  ),
};

// Fields selected by USER_PUBLIC_PROJECTION (_id comes from the document).
type PublicUserFields = Pick<
  UserType,
  | "fullName"
  | "email"
  | "role"
  | "avatarKey"
  | "bio"
  | "highestEducation"
  | "yearsOfExperience"
  | "isVerified"
  | "createdAt"
  | "updatedAt"
>;

// Shape of a user read with USER_PUBLIC_PROJECTION and passed through
// formatUserAvatarUrl: a plain object where avatarKey is replaced by the
// public avatar URL.
export type PublicUser = Omit<PublicUserFields, "avatarKey"> & {
  _id: Types.ObjectId;
  avatar: string | null;
};

// getUserDetailsService additionally selects stripeOnboardingComplete,
// for instructors only.
export type UserDetails = PublicUser & { stripeOnboardingComplete?: boolean };

// List items use USER_LIST_PROJECTION (same fields as PublicUser). When the
// client sends `projection`, only the requested fields are present, plus
// `_id` and `avatar` (null unless `avatarKey` was projected).
export type InstructorListItem = PublicUser;

export const formatUserAvatarUrl = (user: any) => {
  if (!user) return user;
  
  // If it's a mongoose document, convert to plain object
  const plainUser = typeof user.toObject === "function" ? user.toObject() : user;

  const { avatarKey, ...rest } = plainUser;
  return {
    ...rest,
    avatar: avatarKey ? getPublicS3Url(avatarKey) : null,
  };
};

export type StudentListItem = InstructorListItem;

// FUNCTION
export const getInstructorsService = async (
  query: GetInstructorsQuery,
  user: { id: string; role: Role },
): Promise<{
  instructors: InstructorListItem[];
  pagination: Pagination;
}> => {
  // Step 1: Scope the base pipeline by role - admins see every instructor,
  // students see only instructors whose course they have bought.
  if (user.role === Role.Student) {
    const basePipeline: PipelineStage[] = [
      { $match: { student: new Types.ObjectId(user.id) } },
      { $group: { _id: "$instructor" } },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "instructor",
        },
      },
      { $unwind: "$instructor" },
      { $replaceRoot: { newRoot: "$instructor" } },
      USER_LIST_PROJECTION,
    ];

    const { data: instructors, pagination } = await new APIFeatures(
      EnrollmentModel,
      query,
      basePipeline,
    )
      .filter(["isVerified"])
      .search(["fullName", "email"])
      .sort()
      .projection()
      .paginate()
      .exec();

    return { instructors: instructors.map(formatUserAvatarUrl), pagination };
  }

  // Step 2: Admin - scope to the instructor role and strip sensitive/internal fields by default
  const basePipeline: PipelineStage[] = [
    { $match: { role: "instructor" } },
    USER_LIST_PROJECTION,
  ];

  const { data: instructors, pagination } = await new APIFeatures(
    UserModel,
    query,
    basePipeline,
  )
    .filter(["isVerified"])
    .search(["fullName", "email"])
    .sort()
    .projection()
    .paginate()
    .exec();

  return { instructors: instructors.map(formatUserAvatarUrl), pagination };
};

// FUNCTION
export const getPublicInstructorsService = async (
  query: GetInstructorsQuery,
): Promise<{
  instructors: InstructorListItem[];
  pagination: Pagination;
}> => {
  // Public - scope to the instructor role and verified status, stripping sensitive fields
  const basePipeline: PipelineStage[] = [
    { $match: { role: "instructor", isVerified: true } },
    USER_LIST_PROJECTION,
  ];

  const { data: instructors, pagination } = await new APIFeatures(
    UserModel,
    query,
    basePipeline,
  )
    .search(["fullName", "email"])
    .sort()
    .projection()
    .paginate()
    .exec();

  return { instructors: instructors.map(formatUserAvatarUrl), pagination };
};

// FUNCTION
export const getStudentsService = async (
  query: GetStudentsQuery,
  user: { id: string; role: Role },
): Promise<{
  students: StudentListItem[];
  pagination: Pagination;
}> => {
  // Step 1: Scope the base pipeline by role - instructors see only students
  // enrolled in their own courses, admins see all registered students.
  if (user.role === Role.Instructor) {
    const basePipeline: PipelineStage[] = [
      { $match: { instructor: new Types.ObjectId(user.id) } },
      { $group: { _id: "$student" } },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "student",
        },
      },
      { $unwind: "$student" },
      { $replaceRoot: { newRoot: "$student" } },
      { $match: { role: "student" } },
      USER_LIST_PROJECTION,
    ];

    const { data: students, pagination } = await new APIFeatures(
      EnrollmentModel,
      query,
      basePipeline,
    )
      .search(["fullName", "email"])
      .sort()
      .projection()
      .paginate()
      .exec();

    return { students: students.map(formatUserAvatarUrl), pagination };
  }

  // Step 2: Admin - scope to all registered students in UserModel
  const basePipeline: PipelineStage[] = [
    { $match: { role: "student" } },
    USER_LIST_PROJECTION,
  ];

  const { data: students, pagination } = await new APIFeatures(
    UserModel,
    query,
    basePipeline,
  )
    .search(["fullName", "email"])
    .sort()
    .projection()
    .paginate()
    .exec();

  return { students: students.map(formatUserAvatarUrl), pagination };
};

// FUNCTION
export const getUserDetailsService = async (
  id: string,
  role: Role,
  requester: { id: string; role: Role },
): Promise<UserDetails> => {
  // Step 0: Role rules (students: instructors only; instructors: no admins)
  verifyUserViewAccessOrThrow(id, role, requester);

  if (requester.role === Role.Instructor && role === Role.Student) {
    const enrollment = await EnrollmentModel.exists({
      student: new Types.ObjectId(id),
      instructor: new Types.ObjectId(requester.id),
    });

    if (!enrollment) {
      throw new AppError(
        403,
        "You do not have permission to view this student's details",
      );
    }
  }

  // Step 1: Find the user, scoped to the expected role, selecting only public fields
  const user = await UserModel.findOne({ _id: id, role }).select(
    role === Role.Instructor
      ? `${USER_PUBLIC_PROJECTION} stripeOnboardingComplete`
      : USER_PUBLIC_PROJECTION,
  );

  // Step 2: Ensure it exists
  if (!user) {
    throw new AppError(404, `${role} not found`);
  }

  return formatUserAvatarUrl(user);
};

export { USER_PUBLIC_PROJECTION };

// FUNCTION
export const updateUserService = async (
  id: string,
  updateData: Record<string, unknown>,
  session?: ClientSession,
): Promise<HydratedDocument<PublicUserFields>> => {
  // Step 1: Apply the update, restricted to the same public projection as
  // every other user-facing read, since only `password` has `select: false`
  // and findByIdAndUpdate would otherwise return otp/stripe/internal fields
  const updatedUser = await UserModel.findByIdAndUpdate(id, updateData, {
    new: true,
    runValidators: true,
    session,
  }).select(USER_PUBLIC_PROJECTION);

  // Step 2: Ensure the user existed
  if (!updatedUser) {
    throw new AppError(404, "User not found");
  }

  return updatedUser;
};

// FUNCTION
export const getOwnProfileService = async (
  id: string,
): Promise<PublicUser> => {
  const user = await UserModel.findById(id).select(USER_PUBLIC_PROJECTION);
  if (!user) {
    throw new AppError(404, "User not found");
  }
  return formatUserAvatarUrl(user);
};

// FUNCTION
export const updateOwnProfileService = async (
  id: string,
  role: Role,
  body: UpdateProfileBody,
): Promise<PublicUser> => {
  // Step 1: Keep only the fields this role is permitted to change
  const allowedFields = PROFILE_UPDATABLE_FIELDS[role] as readonly string[];
  const disallowedFields = Object.keys(body).filter(
    (field) => !allowedFields.includes(field),
  );

  if (disallowedFields.length > 0) {
    throw new AppError(
      403,
      `${role}s are not allowed to update: ${disallowedFields.join(", ")}`,
    );
  }

  // Step 2: Delete old avatar if replacing it
  if (body.avatarKey) {
    const existingUser = await UserModel.findById(id).select("avatarKey");
    if (existingUser?.avatarKey && existingUser.avatarKey !== body.avatarKey) {
      // Intentionally not awaiting so it runs in background
      deleteS3ObjectService(existingUser.avatarKey).catch(console.error);
    }
  }

  // Step 3: Apply the update
  const updatedUser = await updateUserService(id, body);
  return formatUserAvatarUrl(updatedUser);
};

// FUNCTION
export const updateUserVerificationService = async (
  id: string,
  role: Role,
  body: UpdateUserVerificationBody,
): Promise<PublicUser> => {
  return withMongoTransaction(async (session, setStep) => {
    setStep("finding the user for verification update");
    const user = await UserModel.findOne({ _id: id, role }).session(session);
    if (!user) {
      throw new AppError(404, `${role} not found`);
    }

    if (user.isVerified === body.isVerified) {
      const message = body.isVerified
        ? `${user.role} is already verified`
        : `${user.role} is already unverified`;
      throw new AppError(400, message);
    }

    setStep("updating the user's verification status");
    const updatedUser = await updateUserService(
      id,
      {
        ...body,
        ...(body.isVerified ? {} : { lastVerificationRejectedAt: new Date() }),
      },
      session,
    );

    setStep("sending the verification status email");
    await sendVerificationStatusEmail({
      email: updatedUser.email,
      fullName: updatedUser.fullName,
      isVerified: body.isVerified,
      rejectionReason: body.verificationRejectionReason,
    });

    return formatUserAvatarUrl(updatedUser);
  });
};

// FUNCTION
export const uploadAvatarService = async (
  { fileName, fileType }: UploadAvatarBody,
): Promise<{ uploadUrl: string; fields: Record<string, string>; key: string }> => {
  // Step 1: Build a unique S3 key for the avatar, with the correct extension
  const key = buildS3ObjectKey(
    USER_AVATAR_S3_FOLDER,
    fileName,
    fileType,
    randomUUID(),
  );

  // Step 2: Generate a presigned POST policy capped at the max avatar size
  return getPresignedPostUrlService(
    key,
    fileType,
    USER_MAX_AVATAR_SIZE_IN_BYTES,
  );
};
