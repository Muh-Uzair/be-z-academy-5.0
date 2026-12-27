# Review API Integration Guide

This guide is the frontend contract for the review-management APIs currently implemented by the backend. All paths below are relative to the backend origin.

Base path: `/api/v1/reviews`

## Integration rules

- `GET /` and `GET /:id` are public — no `accessToken` cookie required. Every other route in this guide requires an authenticated session: send the `accessToken` cookie with credentials enabled (`fetch`: `credentials: "include"`; Axios: `withCredentials: true`).
- Success, validation, and application-error responses use `{ status, message, data }`, the same envelope as the auth APIs. See [`authApiIntegrationGuide.md`](./authApiIntegrationGuide.md) for the full envelope and status-code reference — it applies here unchanged.
- Strict validation is used: do not send fields that are not documented for that request. Body and query fields are validated separately; an undocumented field in either causes `400 Validation failed`.
- Requests under `/api` are limited to 5000 per IP per hour.
- The public endpoints (`GET /`, `GET /:id`) are cached on the server for up to 60 seconds. The cache is cleared when a review, or the course or user shown in it, changes, so changes normally show at once. `GET /course/:courseId` is not cached.
- A student may leave exactly one review per course, and only for a course they are enrolled in.
- Creating, updating (rating change), or deleting a review recalculates that course's `averageRating`/`totalReviews` (see the [course guide](./courseApiIntegrationGuide.md)) — re-fetch the course if you're displaying those fields alongside a review action.
- If a student's course purchase is refunded, any review submitted by that student for the refunded course is automatically deleted and the course's `averageRating`/`totalReviews` are recalculated.

## Roles and access

| Route | Allowed caller |
| --- | --- |
| `POST /` | Student only |
| `GET /` | Public (no auth required) |
| `GET /course/:courseId` | Student, Instructor, Admin |
| `GET /:id` | Public (no auth required) |
| `PATCH /:id` | Student only, and only the review's own author |
| `DELETE /:id` | Student (only the review's own author) or Admin (any review) |

A caller with the wrong role receives `403 You do not have permission to perform this action`. A missing/invalid/expired `accessToken` cookie receives the same `401` errors documented for `/auth/me`.

## Review shapes

Only `GET /course/:courseId` (login required) returns the full joined shape below. The two public endpoints, `GET /` and `GET /:id`, return the same shape with some fields removed — see [Public review shape](#public-review-shape).

```json
{
  "_id": "66g1a1b2c3d4e5f678901234",
  "rating": 5,
  "feedback": "Excellent course, very well structured and easy to follow.",
  "reviewByDetails": {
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
  "createdAt": "2026-09-01T12:00:00.000Z",
  "updatedAt": "2026-09-01T12:00:00.000Z"
}
```

The raw `reviewBy`, `course`, and `instructor` id fields are never returned by these endpoints — they are always replaced by the joined `reviewByDetails`, `courseDetails`, and `instructorDetails` objects. `reviewByDetails`/`instructorDetails` hold the same public user fields as the auth guide's `AuthUser` and never include `password`, `otp`, `otpExpires`, `stripeAccountId`, `stripeOnboardingComplete`, `verificationRejectionReason`, or `lastVerificationRejectedAt`. `courseDetails` does **not** include `thumbnailUrl`/`videoUrl` (only computed on the course endpoints) — fetch `GET /api/v1/courses/:id` separately if you need those. Old records may also contain `__v` (an internal version number); ignore it.

### Public review shape

`GET /` and `GET /:id` need no login, so they return the joined shape above **without**:

- `reviewByDetails.email` and `instructorDetails.email` — reviewers' and instructors' emails are never exposed here;
- `courseDetails.totalRevenueInstructor`, `courseDetails.totalRevenueAdmin`, `courseDetails.verificationRejectionReason` and `courseDetails.lastVerificationRejectedAt` — the course's financial totals and the admin's review notes.

Everything else is unchanged (name, bio, education, avatar, the rest of `courseDetails`, etc.). `GET /course/:courseId` is not public and keeps the full shape.

`POST /` and `PATCH /:id` do **not** perform this join — they return the plain review document, with `reviewBy`/`course`/`instructor` as raw ids:

```json
{
  "_id": "66g1a1b2c3d4e5f678901234",
  "rating": 5,
  "feedback": "Excellent course, very well structured and easy to follow.",
  "reviewBy": "66c0a1b2c3d4e5f678901111",
  "course": "66d1a1b2c3d4e5f678901234",
  "instructor": "66c0a1b2c3d4e5f678901222",
  "createdAt": "2026-09-01T12:00:00.000Z",
  "updatedAt": "2026-09-01T12:00:00.000Z"
}
```

## API 1 — Create review

`POST /api/v1/reviews`

Student only. `instructor` is derived server-side from the course, not sent by the client.

### Request body

```json
{
  "course": "66d1a1b2c3d4e5f678901234",
  "rating": 5,
  "feedback": "Excellent course, very well structured and easy to follow."
}
```

| Field | Rules |
| --- | --- |
| `course` | Required, non-empty string (Course `_id`). |
| `rating` | Required, integer between 1 and 5 (a numeric string is also accepted). |
| `feedback` | Required, trimmed, 10–1000 characters. |

### Success response

HTTP `201`

```json
{
  "status": "success",
  "message": "Review created successfully",
  "data": {
    "review": { /* plain review document, see above */ }
  }
}
```

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 400 | `Validation failed` | A field is missing, out of range, or an undocumented field is sent. |
| 401 | *(see auth guide `/me` 401 rows)* | Access-token cookie missing/invalid/expired. |
| 403 | `You do not have permission to perform this action` | Caller is not a student. |
| 403 | `You must be enrolled in this course to review it` | Student is not enrolled in the course. |
| 400 | `You have already reviewed this course` | Student already left a review for this course. |
| 400 | `"<student id>" already exists. Please use a different reviewBy` | The same review was submitted twice at the same moment (e.g. a double click). Treat it like the row above, and disable the button while sending. |
| 400 | `Invalid value "<value>" for field "_id"` | `course` is not a valid Mongo ObjectId. |
| 404 | `Course not found` | No course exists with that `id`. |

## API 2 — Update review

`PATCH /api/v1/reviews/:id`

Student only, and only the review's own author. All fields are optional, but at least one must be sent.

### URL params

| Param | Rules |
| --- | --- |
| `id` | Required, non-empty string. |

### Request body

```json
{
  "rating": 4,
  "feedback": "Updated feedback after finishing the advanced modules."
}
```

| Field | Rules |
| --- | --- |
| `rating` | Optional, integer between 1 and 5 (a numeric string is also accepted). |
| `feedback` | Optional, trimmed, 10–1000 characters. |

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Review updated successfully",
  "data": {
    "review": { /* plain review document, see above */ }
  }
}
```

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 400 | `Validation failed` | Body is empty, a field fails its shape rules, or an undocumented field is sent. |
| 401 | *(see auth guide `/me` 401 rows)* | Access-token cookie missing/invalid/expired. |
| 403 | `You do not have permission to perform this action` | Caller is not a student. |
| 400 | `Invalid value "<value>" for field "_id"` | `id` is not a valid Mongo ObjectId. |
| 403 | `You do not have permission to modify this review` | Caller is a student but not this review's author. |
| 404 | `Review not found` | No review exists with that `id`. |

## API 3 — Get reviews for a course

`GET /api/v1/reviews/course/:courseId`

Behavior differs by role:

- **Student** — returns the single review left by the logged-in student for that course. Student id is taken from the `accessToken` cookie.
- **Admin** — returns all reviews for that course (paginated). The course's existence is not checked: an unknown `courseId` returns an empty list.
- **Instructor** — verifies the course belongs to the caller; if yes, returns all reviews for that course (paginated). If the course does not belong to the instructor, `403` is returned.

### URL params

| Param | Rules |
| --- | --- |
| `courseId` | Required, non-empty string (Course `_id`). |

### Query parameters (Admin and Instructor only — ignored for Student, but still validated, so an invalid value returns `400` for every role)

| Param | Type | Default | Notes |
| --- | --- | --- | --- |
| `rating` | number (1–5) | — | Filter by exact rating. |
| `search` | string | — | Case-insensitive search against `feedback`. |
| `projection` | string | — | Comma-separated Mongo field projection, applied as in [API 5](#api-5--list-reviews). |
| `page` | number (≥1) | `1` | |
| `limit` | number (1–100) | `10` | |
| `sortBy` | string | `createdAt` | |
| `sortOrder` | `"asc" \| "desc"` | `desc` | |

Leave unused params out: an empty value (e.g. `search=`) or a repeated param returns `400 Validation failed`.

### Success response — Student

HTTP `200`

If the student has reviewed this course:

```json
{
  "status": "success",
  "message": "Review details fetched successfully",
  "data": {
    "review": { /* joined review shape, see above */ }
  }
}
```

If the student has **not** reviewed this course:

```json
{
  "status": "success",
  "message": "Review details fetched successfully",
  "data": {
    "review": null
  }
}
```

### Success response — Admin / Instructor

HTTP `200`

```json
{
  "status": "success",
  "message": "Reviews fetched successfully",
  "data": {
    "reviews": [ /* joined review shape, see above */ ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "totalDocuments": 8,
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
| 403 | `You do not have permission to perform this action` | Caller is not a student, instructor, or admin. |
| 403 | `You do not have permission to view reviews for this course` | Instructor is not the owner of this course. |
| 404 | `Course not found` | Instructor case — no course exists with that `courseId`. |
| 400 | `Invalid value "<value>" for field "_id"` | Instructor case — `courseId` is not a valid Mongo ObjectId. |
| 500 | `Something went wrong. Please try again later.` | Student/Admin case — `courseId` is not a valid Mongo ObjectId. |


## API 4 — Delete review

`DELETE /api/v1/reviews/:id`

Restricted to **Student** and **Admin** callers. An authenticated student may only delete their own review (`reviewBy === user.id`); an Admin may delete any review. Instructors are blocked at the router level.

### URL params

| Param | Rules |
| --- | --- |
| `id` | Required, non-empty string. |

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Review deleted successfully",
  "data": null
}
```

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 401 | *(see auth guide `/me` 401 rows)* | Access-token cookie missing/invalid/expired. |
| 400 | `Invalid value "<value>" for field "_id"` | `id` is not a valid Mongo ObjectId. |
| 403 | `You do not have permission to perform this action` | Caller is an instructor. |
| 403 | `You do not have permission to delete this review` | Caller is a student but not the review's author. |
| 404 | `Review not found` | No review exists with that `id`. |

## API 5 — List reviews

`GET /api/v1/reviews`

Public. Returns a paginated, sortable, searchable, filterable list of reviews, in the [public review shape](#public-review-shape) (no emails, no course revenue/review-note fields).

### Query parameters

| Param | Type | Default | Notes |
| --- | --- | --- | --- |
| `course` | string | — | Filter by course `_id`. |
| `instructor` | string | — | Filter by instructor `_id`. |
| `reviewBy` | string | — | Filter by the reviewing student's `_id`. |
| `rating` | number (1–5) | — | Filter by exact rating. |
| `search` | string | — | Case-insensitive search against `feedback`. |
| `projection` | string | — | Comma-separated Mongo field projection. |
| `page` | number (≥1) | `1` | |
| `limit` | number (1–100) | `10` | |
| `sortBy` | string | `createdAt` | |
| `sortOrder` | `"asc" \| "desc"` | `desc` | |

Leave unused params out: an empty value (e.g. `search=`) or a repeated param returns `400 Validation failed`. All params are optional and sent as query-string values (strings); `page`/`limit`/`rating` are coerced to numbers server-side. `course`, `instructor` and `reviewBy` must be valid ObjectIds — a malformed value returns `500`. `projection` is applied after the joins: each item holds only the requested fields plus `_id`. A projected part of a joined user (e.g. `reviewByDetails.fullName`) also gets `avatar`, which is `null` unless `reviewByDetails.avatarKey` is projected too.

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Reviews fetched successfully",
  "data": {
    "reviews": [ /* public review shape, see above */ ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "totalDocuments": 5,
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
| 500 | `Something went wrong. Please try again later.` | An id filter is not a valid ObjectId. |

## API 6 — Get review details

`GET /api/v1/reviews/:id`

Public. Fetches a single review by id, with references joined, in the [public review shape](#public-review-shape) (no emails, no course revenue/review-note fields).

### URL params

| Param | Rules |
| --- | --- |
| `id` | Required, non-empty string (Mongo `_id`). |

### Success response

HTTP `200`

```json
{
  "status": "success",
  "message": "Review details fetched successfully",
  "data": {
    "review": { /* public review shape, see above */ }
  }
}
```

### Possible errors

| HTTP status | Message | When |
| --- | --- | --- |
| 404 | `Review not found` | No review exists with that `id`. |
| 500 | `Something went wrong. Please try again later.` | `id` is not a valid Mongo ObjectId. |

## Frontend types

Copy [`src/response-types/reviewResponseTypes.ts`](../../src/response-types/reviewResponseTypes.ts) into the frontend project. It is a pure TypeScript file with no backend imports (it reuses `AuthUser`/`SuccessApiResponse`/`ApiErrorResponse` from [`authResponseTypes.ts`](../../src/response-types/authResponseTypes.ts) and `Pagination` from [`userResponseTypes.ts`](../../src/response-types/userResponseTypes.ts)) and exports `Review` (full joined shape, for API 3), `PublicReview` (public shape, for API 5/API 6), `ReviewDocument` (plain shape, for API 1/API 2), `ReviewUserSummary`, `ReviewCourseSummary`, `CreateReviewResponse`, `GetReviewsResponse`, `GetReviewsByCourseIdStudentResponse` (Student), `GetReviewsByCourseIdResponse` (Admin/Instructor), `GetReviewDetailsResponse`, `UpdateReviewResponse`, and `DeleteReviewResponse`.
