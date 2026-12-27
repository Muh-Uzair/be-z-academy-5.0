export const OTP_EXPIRY_IN_MS = 10 * 60 * 1000;

export const ACCESS_TOKEN_EXPIRES_IN = "7d";
export const REFRESH_TOKEN_EXPIRES_IN = "30d";

// The cookies must live as long as the tokens above
export const ACCESS_TOKEN_MAX_AGE_IN_MS = 7 * 24 * 60 * 60 * 1000;
export const REFRESH_TOKEN_MAX_AGE_IN_MS = 30 * 24 * 60 * 60 * 1000;
