import express, { Request, Response, NextFunction } from "express";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import cors from "cors";
import authRouter from "./routes/authRoute";
import userRouter from "./routes/userRoute";
import categoryRouter from "./routes/categoryRoute";
import courseRouter from "./routes/courseRoute";
import stripeRouter from "./routes/stripeRoute";
import enrollmentRouter from "./routes/enrollmentRoute";
import transactionRouter from "./routes/transactionRoute";
import reviewRouter from "./routes/reviewRoute";
import statRouter from "./routes/statRoute";
import cardRouter from "./routes/cardRoute";
import dashboardRouter from "./routes/dashboardRoute";
import AppError from "./utils/appError";
import globalErrorHandler from "./controllers/errorController";
import sendResponse from "./utils/sendResponse";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import { clean as xssClean } from "xss-clean/lib/xss";
import hpp from "hpp";
import { connectDB } from "./lib/db";

// ─── Process-level Safety Nets ────────────────────────────────────────────────

process.on("uncaughtException", (err: Error) => {
  console.error("UNCAUGHT EXCEPTION! Shutting down...");
  console.error(err.name, err.message);
  process.exit(1);
});

process.on("unhandledRejection", (err: Error) => {
  console.error("UNHANDLED REJECTION! Shutting down...");
  console.error(err.name, err.message);
  process.exit(1);
});

// ─── App ──────────────────────────────────────────────────────────────────────

const app = express();

// Trust the proxy (e.g., Cloudflare Tunnel) so rate limiter and IP-based modules work correctly
app.set("trust proxy", 1);

app.use(morgan("dev"));

// TEMPORARY: allow all origins (reflects the request origin so cookies still work).
// Restrict to an allowlist before production.
app.use(cors({ origin: true, credentials: true }));

// Vercel invokes the exported app directly, so initialize MongoDB before handling requests.
app.use((_req, _res, next) => {
  connectDB().then(() => next(), next);
});

// Stripe webhook needs the raw request body for signature verification, so
// it must be mounted before the JSON body parser consumes/parses it.
app.use("/api/v1/stripe", stripeRouter);

// Body parser, reading data from body into req.body
app.use(express.json({ limit: "10kb" }));

// Cookie parser, reading cookies into req.cookies
app.use(cookieParser());

// ─── Security Middleware ──────────────────────────────────────────────────────

// Data sanitization against NoSQL query injection
app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body);
  if (req.query) mongoSanitize.sanitize(req.query);
  if (req.params) mongoSanitize.sanitize(req.params);
  if (req.headers) mongoSanitize.sanitize(req.headers);
  next();
});

// Data sanitization against XSS
app.use((req, res, next) => {
  const sanitizeObject = (
    obj: Record<string, unknown> | null | undefined,
  ): void => {
    if (!obj) return;
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const value = obj[key];
        if (typeof value === "string") {
          obj[key] = xssClean(value);
        } else if (typeof value === "object") {
          sanitizeObject(value as Record<string, unknown> | null);
        }
      }
    }
  };

  sanitizeObject(req.body);
  sanitizeObject(req.query);
  sanitizeObject(req.params);
  sanitizeObject(req.headers);

  next();
});

// Prevent parameter pollution
app.use(
  hpp({
    whitelist: [
      // Add fields here that are allowed to have duplicate parameters in the query string
    ],
  }),
);

// Set security HTTP headers
app.use(helmet());

const limiter = rateLimit({
  max: 5000, // Limit each IP to 100 requests per windowMs
  windowMs: 60 * 60 * 1000, // 1 hour
  message: "Too many requests from this IP, please try again in an hour!",
});

app.use("/api", limiter);

// ─── Routes ───────────────────────────────────────────────────────────────────

app.get("/health", (_req: Request, res: Response) => {
  sendResponse(res, 200, {
    status: "success",
    message: "zAcademy 5.0 backend is running",
    data: null,
  });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/courses", courseRouter);
app.use("/api/v1/enrollments", enrollmentRouter);
app.use("/api/v1/transactions", transactionRouter);
app.use("/api/v1/reviews", reviewRouter);
app.use("/api/v1/stats", statRouter);
app.use("/api/v1/cards", cardRouter);
app.use("/api/v1/dashboard", dashboardRouter);

// ─── Unhandled Routes ─────────────────────────────────────────────────────────

app.all(
  "/{*splat}",
  (req: Request, _res: Response, next: NextFunction): void => {
    next(
      new AppError(
        404,
        `Cannot find ${req.method} ${req.originalUrl} on this server`,
      ),
    );
  },
);

//

// ─── Global Error Handler (must be last) ─────────────────────────────────────

app.use(globalErrorHandler);

export default app;
