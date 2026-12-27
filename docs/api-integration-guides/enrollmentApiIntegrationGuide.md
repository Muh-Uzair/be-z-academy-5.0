# Enrollment API Integration Guide

This guide is the frontend contract for the enrollment-management APIs currently implemented by the backend. All paths below are relative to the backend origin.

Base path: `/api/v1/enrollments`

## Integration rules

- Every route in this guide requires an authenticated session: send the `accessToken` cookie with credentials enabled (`fetch`: `credentials: "include"`; Axios: `withCredentials: true`).
- Success, validation, and application-error responses use `{ status, message, data }`, the same envelope as the auth APIs. See [`authApiIntegrationGuide.md`](./authApiIntegrationGuide.md) for the full envelope and status-code reference — it applies here unchanged.
- Strict validation is used: do not send fields that are not documented for that request. An undocumented query param causes `400 Validation failed`.
- Requests under `/api` are limited to 5000 per IP per hour.
- Enrollments are created automatically by the backend (via the Stripe `payment_intent.succeeded` webhook) when a student completes a course payment — there is no create/delete endpoint here. Creation is asynchronous: an enrollment appears a moment after the payment succeeds, not when the payment-intent API returns (see the course guide's payment-intent API). An enrollment is **deleted** when its purchase is refunded (by the student's refund request, or by the `charge.refunded` webhook for refunds made in the Stripe Dashboard), so the course disappears from these lists. The only mutation this router exposes is the watch-progress update (API 3 below).

## Roles and access

| Route | Allowed caller | Visibility |
| --- | --- | --- |
| `GET /` | Any authenticated user | Admin sees every enrollment; Instructor sees only enrollments in their own courses; Student sees only their own enrollments. |
| `GET /:id` | Any authenticated user | Admin can view any enrollment; Instructor/Student can only view an enrollment where they are the instructor/student on it (`403` otherwise). |
| `PATCH /:id/progress` | Any authenticated user | Only the enrolled **student** may update their own enrollment's progress (`403` otherwise, including for Admin/Instructor). |

Unlike other routers, there is no `restrictTo(...)` role gate on these routes — every role is allowed to call them, and the actual scoping/ownership check happens inside the service layer.

A missing/invalid/expired `accessToken` cookie receives the same `401` errors documented for `/auth/me`.

## Enrollment shape

Every enrollment object returned by these APIs looks like:

```json
{
  "_id": "66e1a1b2c3d4e5f678901234",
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
    "thumbnailUrl": "https://s3.<region>.amazonaws.com/<bucket>/5.0/courses/thumbnails/<uuid>-bootcamp-thumbnail.jpeg",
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
  "transactionDetails": {
    "_id": "66f1a1b2c3d4e5f678901555",
    "transactionId": "pi_3PXXXXXXXXXXXXXX",
    "stripeChargeId": "ch_3PXXXXXXXXXXXXXX",
    "currency": "usd",
    "student": "66c0a1b2c3d4e5f678901111",
    "course": "66d1a1b2c3d4e5f678901234",
    "isCourseDeleted": false,
    "courseDetails": null,
    "instructor": "66c0a1b2c3d4e5f678901222",
    "totalPrice": 49.99,
    "amountPaid": 49.99,
    "amountPaidAt": "2026-09-01T12:00:00.000Z",
    "paymentStatus": "paid",
    "adminCommissionPercentage": 5,
    "adminCommission": 2.5,
    "instructorRevenue": 47.49,
    "createdAt": "2026-09-01T12:00:00.000Z",
    "updatedAt": "2026-09-01T12:00:00.000Z"
  },
  "enrolledAt": "2026-09-01T12:00:00.000Z",
  "totalDurationWatchedInMinutes": 120,
  "watchPercentage": 25,
  "watchedCompletely": false,
  "watchedCompletelyAt": null,
  "mostRecentlySeen": true,
  "certificateIssued": false,
  "certificateIssuedAt": null,
  "createdAt": "2026-09-01T12:00:00.000Z",
  "updatedAt": "2026-09-05T09:00:00.000Z"
}
```

The raw `student`, `course`, `instructor`, and `transaction` id fields are not returned at the top level (API 1 and API 2) — they are replaced by the joined `studentDetails`, `courseDetails`, `instructorDetails`, and `transactionDetails` objects. `studentDetails`/`instructorDetails` hold the same public user fields as the auth guide's `AuthUser` and never include `password`, `otp`, `otpExpires`, `stripeAccountId`, `stripeOnboardingComplete`, `verificationRejectionReason`, or `lastVerificationRejectedAt`. `courseDetails` and `transactionDetails` are the full course/transaction records (the course's own `instructor`/`category` stay raw ids). Old records may also contain `__v` (an internal version number); ignore it.

`courseDetails` includes `thumbnailUrl` for displaying the course thumbnail. It does not include `videoUrl`; fetch `GET /api/v1/courses/:id` separately if you need the course video.

## API 1 — List enrollments

`GET /api/v1/enrollments`

Returns a paginated, sortable, filterable list of enrollments, scoped by the caller's role (see Roles and access above).

### Query parameters

| Param | Type | Default | Notes |
| --- | --- | --- | --- |
| `student` | string | — | Filter by student `_id`. |
| `course` | string | — | Filter by course `_id`. |
| `instructor` | string | — | Filter by instructor `_id`. |
| `transaction` | string | — | Filter by transaction `_id`. |
| `watchedCompletely` | `"true" \| "false"` | — | Filter by completion state. |
| `continueWatching` | `"true" \| "false"` | — | For students, when `true`, return only enrollments that have been started (`watchPercentage > 0`) — completed ones are **not** excluded; combine with `watchedCompletely=false` to hide them. Also changes the default sort (see below). For Admin and Instructor callers it filters nothing, but `true` still changes the default sort. |
| `certificateIssued` | `"true" \| "false"` | — | Filter by certificate-issued state. |
| `projection` | string | — | Comma-separated Mongo field projection, applied after the joins. Must include `courseDetails` (or a `courseDetails.*` path), otherwise the request fails with `500`. |
| `page` | number (≥1) | `1` | |
| `limit` | number (1–100) | `10` | |
| `sortBy` | string | — | Without `sortBy`, results are sorted newest `createdAt` first — or, with `continueWatching=true`, `mostRecentlySeen` first, then most recently updated. |
| `sortOrder` | `"asc" \| "desc"` | `desc` | Only applies together with `sortBy`. |

Leave unused params out: an empty value (e.g. `search=`) or a repeated param returns `400 Validation failed`. All params are optional and sent as query-string values (strings); `page`/`limit` are coerced to numbers server-side. With `projection`, each item holds only the requested fields plus `_id` and `courseDetails.thumbnailUrl`, which is an empty string `""` unless `courseDetails` or `courseDetails.thumbnailKey` is projected. A projected part of a joined user (e.g. `studentDetails.fullName`) also gets `avatar`, which is `null` unless `studentDetails.avatarKey` is projected too. There is no `search` param on this endpoint. `student`, `course`, `instructor` and `transaction` must be valid ObjectIds — a malformed value returns `500`.

For the Continue Watching page, use:

`GET /api/v1/enrollments?continueWatching=true`

The response keeps the standard enrollment shape. The frontend can use
`mostRecentlySeen: true` to identify the student's latest course for the hero
section, while the remaining returned enrollments can be shown in the course
grid.

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Enrollments fetched successfully",
  "data": {
    "enrollments": [ /* Enrollment shape, see above */ ],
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
| 500 | `Something went wrong. Please try again later.` | An id filter is not a valid ObjectId, or `projection` leaves out `courseDetails`. |

## API 2 — Get enrollment details

`GET /api/v1/enrollments/:id`

### URL params

| Param | Rules |
| --- | --- |
| `id` | Required, non-empty string (Mongo `_id`). |

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Enrollment details fetched successfully",
  "data": {
    "enrollment": { /* Enrollment shape, see above */ }
  }
}
```

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 401 | *(see auth guide `/me` 401 rows)* | Access-token cookie missing/invalid/expired. |
| 403 | `You do not have permission to access this enrollment` | Caller is an Instructor/Student who is not a party to this enrollment. |
| 404 | `Enrollment not found` | No enrollment exists with that `id`. |
| 500 | `Something went wrong. Please try again later.` | `id` is not a valid ObjectId. |

## API 3 — Update watch progress

`PATCH /api/v1/enrollments/:id/progress`

Reports how far into the course video the student has played, e.g. from the video player's `timeupdate`/`pause`/`ended` handlers or an `onStop` heartbeat. The backend tracks the **furthest position ever reached** — sending a smaller `lastPositionInSeconds` (e.g. after rewinding to rewatch a part) never lowers `watchPercentage`, and a position beyond the course's duration is capped at 100%.

Side effects on every call:
- `totalDurationWatchedInMinutes` and `watchPercentage` are recomputed from the furthest position reached.
- The first time `watchPercentage` crosses 95%, `watchedCompletely` becomes `true` and `watchedCompletelyAt` is set (once — it is never re-set on later calls).
- This enrollment's `mostRecentlySeen` becomes `true`, and it is cleared to `false` on every other enrollment belonging to the same student — so at most one of a student's enrollments is ever "most recently seen".

### URL params

| Param | Rules |
| --- | --- |
| `id` | Required, non-empty string (Mongo `_id`). |

### Request body

| Field | Type | Rules |
| --- | --- | --- |
| `lastPositionInSeconds` | number | Required, `>= 0` (a numeric string is also accepted; an empty string or `null` counts as `0`). The video's current playback position in seconds. |

`totalDurationWatchedInMinutes` and `watchPercentage` are rounded to 2 decimals.

```json
{
  "lastPositionInSeconds": 754
}
```

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Enrollment progress updated successfully",
  "data": {
    "enrollment": {
      "_id": "66e1a1b2c3d4e5f678901234",
      "student": "66c0a1b2c3d4e5f678901111",
      "course": "66d1a1b2c3d4e5f678901234",
      "instructor": "66c0a1b2c3d4e5f678901222",
      "transaction": "66f1a1b2c3d4e5f678901555",
      "enrolledAt": "2026-09-01T12:00:00.000Z",
      "totalDurationWatchedInMinutes": 12.57,
      "watchPercentage": 2.62,
      "watchedCompletely": false,
      "watchedCompletelyAt": null,
      "mostRecentlySeen": true,
      "certificateIssued": false,
      "certificateIssuedAt": null,
      "createdAt": "2026-09-01T12:00:00.000Z",
      "updatedAt": "2026-09-14T09:00:00.000Z"
    }
  }
}
```

Note this response's `enrollment` is the **raw** document — `student`/`course`/`instructor`/`transaction` are plain id strings here, unlike the `studentDetails`/`courseDetails`/`instructorDetails`/`transactionDetails` joined shape returned by API 1 and API 2.

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 400 | `Validation failed` | `lastPositionInSeconds` is missing, negative, non-numeric, or an undocumented field is sent. |
| 400 | `Invalid value "<value>" for field "_id"` | `id` is not a valid Mongo ObjectId. |
| 400 | `This course has no duration set, so progress cannot be tracked` | The enrolled course's `totalDurationInMinutes` is `0`. |
| 401 | *(see auth guide `/me` 401 rows)* | Access-token cookie missing/invalid/expired. |
| 403 | `You do not have permission to update this enrollment's progress` | Caller is not the student on this enrollment (includes Admin/Instructor). |
| 404 | `Enrollment not found` | No enrollment exists with that `id`. |
| 404 | `Course not found` | The enrollment's course was deleted. |

## Frontend types

Copy [`src/response-types/enrollmentResponseTypes.ts`](../../src/response-types/enrollmentResponseTypes.ts) into the frontend project. It is a pure TypeScript file with no backend imports (it reuses `AuthUser`/`SuccessApiResponse`/`ApiErrorResponse` from [`authResponseTypes.ts`](../../src/response-types/authResponseTypes.ts) and `Pagination` from [`userResponseTypes.ts`](../../src/response-types/userResponseTypes.ts)) and exports `Enrollment`, `EnrollmentUserSummary`, `EnrollmentCourseSummary`, `EnrollmentTransactionSummary`, `GetEnrollmentsResponse`, `GetEnrollmentDetailsResponse`, `RawEnrollment`, `UpdateEnrollmentProgressRequestBody`, and `UpdateEnrollmentProgressResponse`.
