# Transaction API Integration Guide

This guide is the frontend contract for the transaction-management APIs currently implemented by the backend. All paths below are relative to the backend origin.

Base path: `/api/v1/transactions`

## Integration rules

- Every route in this guide requires an authenticated session: send the `accessToken` cookie with credentials enabled (`fetch`: `credentials: "include"`; Axios: `withCredentials: true`).
- Success, validation, and application-error responses use `{ status, message, data }`, the same envelope as the auth APIs. See [`authApiIntegrationGuide.md`](./authApiIntegrationGuide.md) for the full envelope and status-code reference — it applies here unchanged.
- Strict validation is used: do not send fields that are not documented for that request. An undocumented query param causes `400 Validation failed`.
- Requests under `/api` are limited to 5000 per IP per hour.
- Transactions are written only by the payment flow — there is no create/update/delete endpoint here. This router is read-only. A `pending` transaction is created by the course payment-intent API (`POST /api/v1/courses/:id/payment-intent`); the Stripe `payment_intent.succeeded` / `payment_intent.payment_failed` webhooks mark it `paid` / `failed`; a student refund request (`POST /api/v1/courses/:id/refund`) marks it `refunded`, with the `charge.refunded` webhook as a backup (and for refunds made from the Stripe Dashboard).

## Roles and access

| Route | Allowed caller | Visibility |
| --- | --- | --- |
| `GET /` | Any authenticated user | Admin sees every transaction; Instructor sees only transactions for their own courses; Student sees only their own transactions. |
| `GET /:id` | Any authenticated user | Admin can view any transaction; Instructor/Student can only view a transaction where they are the instructor/student on it (`403` otherwise). |

Unlike other routers, there is no `restrictTo(...)` role gate on these routes — every role is allowed to call them, and the actual scoping/ownership check happens inside the service layer.

A missing/invalid/expired `accessToken` cookie receives the same `401` errors documented for `/auth/me`.

## Transaction shape

Every transaction object returned by these APIs looks like:

```json
{
  "_id": "66f1a1b2c3d4e5f678901555",
  "transactionId": "pi_3PXXXXXXXXXXXXXX",
  "stripeChargeId": "ch_3PXXXXXXXXXXXXXX",
  "currency": "usd",
  "studentDetails": {
    "_id": "66c0a1b2c3d4e5f678901111",
    "fullName": "John Doe",
    "email": "john@example.com",
    "bio": "Computer science student",
    "highestEducation": "Bachelor's degree",
    "yearsOfExperience": 0,
    "isVerified": true,
    "role": "student",
    "createdAt": "2026-08-20T10:00:00.000Z",
    "updatedAt": "2026-08-20T10:00:00.000Z",
    "avatar": null
  },
  "courseDetails": {
    "_id": "66d1a1b2c3d4e5f678901234",
    "title": "Complete Web Development Bootcamp",
    "description": "Learn frontend, backend, and full-stack web development from scratch.",
    "price": 49.99,
    "level": "beginner",
    "instructor": "66c0a1b2c3d4e5f678901222",
    "category": "66c0a1b2c3d4e5f678901333",
    "isVerified": true,
    "verificationRejectionReason": null,
    "lastVerificationRejectedAt": null,
    "averageRating": 4.5,
    "totalReviews": 12,
    "totalStudentsEnrolled": 340,
    "totalDurationInMinutes": 480,
    "totalRevenueInstructor": 15980,
    "totalRevenueAdmin": 840,
    "slug": "complete-web-development-bootcamp-a1b2c3d4",
    "createdAt": "2026-08-25T10:00:00.000Z",
    "updatedAt": "2026-08-25T10:00:00.000Z"
  },
  "instructorDetails": {
    "_id": "66c0a1b2c3d4e5f678901222",
    "fullName": "Jane Smith",
    "email": "jane@example.com",
    "bio": "Backend engineering instructor",
    "highestEducation": "Master's degree",
    "yearsOfExperience": 6,
    "isVerified": true,
    "role": "instructor",
    "createdAt": "2026-08-01T10:00:00.000Z",
    "updatedAt": "2026-08-01T10:00:00.000Z",
    "avatar": null
  },
  "isCourseDeleted": false,
  "totalPrice": 49.99,
  "amountPaid": 49.99,
  "amountPaidAt": "2026-09-01T12:00:00.000Z",
  "paymentStatus": "paid",
  "adminCommissionPercentage": 5,
  "adminCommission": 2.5,
  "instructorRevenue": 47.49,
  "createdAt": "2026-09-01T12:00:00.000Z",
  "updatedAt": "2026-09-01T12:00:00.000Z"
}
```

The raw `student`, `course`, and `instructor` id fields are never returned directly — they are always replaced by the joined `studentDetails`, `courseDetails`, and `instructorDetails` objects. `studentDetails`/`instructorDetails` hold the same public user fields as the auth guide's `AuthUser` and never include `password`, `otp`, `otpExpires`, `stripeAccountId`, `stripeOnboardingComplete`, `verificationRejectionReason`, or `lastVerificationRejectedAt`. `courseDetails` is the full course record (its own `instructor`/`category` stay raw ids). Old records may also contain `__v` (an internal version number); ignore it.

`isCourseDeleted` is a boolean indicating whether the course tied to this transaction was deleted. When `isCourseDeleted: true`, `courseDetails` contains the frozen snapshot of the course metadata at the time of deletion, ensuring the transaction remains fully readable without breaking client rendering.

`courseDetails` does **not** include `thumbnailUrl` or `videoUrl` (those are only computed on the course endpoints themselves) — fetch `GET /api/v1/courses/:id` separately if you need to display the course's thumbnail or video.

`paymentStatus` is one of `"pending"`, `"paid"`, `"failed"`, `"refund_processing"`, `"refunded"`. `"refund_processing"` is a brief transient state set the moment a refund request is claimed, just before Stripe is called — the same request flips it to `"refunded"` as soon as Stripe accepts the refund (or back to `"paid"` if the Stripe call itself failed). A `"pending"` transaction is set to `"failed"` when the payment fails, when the student starts a new checkout after the course price changed, or when the instructor deletes the course before the payment is completed.

## API 1 — List transactions

`GET /api/v1/transactions`

Returns a paginated, sortable, searchable, filterable list of transactions, scoped by the caller's role (see Roles and access above).

### Query parameters

| Param | Type | Default | Notes |
| --- | --- | --- | --- |
| `student` | string | — | Filter by student `_id`. |
| `course` | string | — | Filter by course `_id`. Does not find transactions of a deleted course (`isCourseDeleted: true`). |
| `instructor` | string | — | Filter by instructor `_id`. |
| `paymentStatus` | `"pending" \| "paid" \| "failed" \| "refund_processing" \| "refunded"` | — | Filter by payment status. |
| `search` | string | — | Case-insensitive search against `transactionId`. |
| `projection` | string | — | Comma-separated Mongo field projection. |
| `page` | number (≥1) | `1` | |
| `limit` | number (1–100) | `10` | |
| `sortBy` | string | `createdAt` | |
| `sortOrder` | `"asc" \| "desc"` | `desc` | |

Leave unused params out: an empty value (e.g. `search=`) or a repeated param returns `400 Validation failed`. All params are optional and sent as query-string values (strings); `page`/`limit` are coerced to numbers server-side. `student`, `course` and `instructor` must be valid ObjectIds — a malformed value returns `500`. `projection` is applied after the joins: each item holds only the requested fields plus `_id`. A projected part of a joined user (e.g. `studentDetails.fullName`) also gets `avatar`, which is `null` unless `studentDetails.avatarKey` is projected too.

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Transactions fetched successfully",
  "data": {
    "transactions": [ /* Transaction shape, see above */ ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "totalDocuments": 3,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 400 | `Validation failed` | An invalid or undocumented query param is sent. |
| 401 | *(see auth guide `/me` 401 rows)* | Access-token cookie missing/invalid/expired. |
| 500 | `Something went wrong. Please try again later.` | An id filter is not a valid ObjectId. |

## API 2 — Get transaction details

`GET /api/v1/transactions/:id`

### URL params

| Param | Rules |
| --- | --- |
| `id` | Required, non-empty string (Mongo `_id`). |

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Transaction details fetched successfully",
  "data": {
    "transaction": { /* Transaction shape, see above */ }
  }
}
```

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 401 | *(see auth guide `/me` 401 rows)* | Access-token cookie missing/invalid/expired. |
| 403 | `You do not have permission to access this transaction` | Caller is an Instructor/Student who is not a party to this transaction. |
| 404 | `Transaction not found` | No transaction exists with that `id`. |
| 500 | `Something went wrong. Please try again later.` | `id` is not a valid ObjectId. |

## Frontend types

Copy [`src/response-types/transactionResponseTypes.ts`](../../src/response-types/transactionResponseTypes.ts) into the frontend project. It is a pure TypeScript file with no backend imports (it reuses `AuthUser`/`SuccessApiResponse`/`ApiErrorResponse` from [`authResponseTypes.ts`](../../src/response-types/authResponseTypes.ts) and `Pagination` from [`userResponseTypes.ts`](../../src/response-types/userResponseTypes.ts)) and exports `Transaction`, `TransactionUserSummary`, `TransactionCourseSummary`, `GetTransactionsResponse`, and `GetTransactionDetailsResponse`.
