// Google sign-in contract of the backend (response.md, "security and Google sign-in").
import { ApiError, errorText, request } from "@/lib/api";

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID?.trim() ?? "";

/** POST /api/v1/auth/google */
export type GoogleLoginRequest = { id_token: string; account_type: "admin" };

/** Admins never get tokens here: verify the emailed OTP next (POST /api/v1/auth/verify-otp). */
export type OtpChallenge = {
  account_id: string;
  account_type: "admin";
  otp_required: true;
  otp_expires_in: number;
};

/** POST /api/v1/admins/register/google. Name and email come from Google; send nothing else. */
export type GoogleRegisterRequest = {
  id_token: string;
  signup_code?: string;
  phone_number?: string;
};

/** 201 body `data`. No tokens: send the admin to sign in. */
export type RegisteredAdmin = { admin_id: string; is_approved: boolean; is_owner: boolean };

export function googleErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Could not reach the server. Try again.";
  switch (error.code) {
    case "ADMIN_ACCOUNT_NOT_REGISTERED":
      return "No admin account uses this Google email. Create an account first.";
    case "ACCOUNT_NOT_APPROVED":
      return "Your account is awaiting approval from an administrator.";
    case "ACCOUNT_BLOCKED":
      return "Your account is blocked.";
    case "GOOGLE_ACCOUNT_MISMATCH":
      return "This account is linked to a different Google account. Use that one or your password.";
    case "CONFLICT":
      return "An admin account already exists for this Google account. Sign in instead.";
    case "FORBIDDEN":
      return "Invalid signup code.";
    case "RATE_LIMITED":
      return "Too many attempts. Try again later.";
    case "UNAUTHORIZED":
      return "Google sign-in could not be verified. Try again.";
  }
  if (error.status === 404) return "New admin signup is turned off.";
  if (error.status === 503) return "Google sign-in is not configured on the server.";
  return errorText(error);
}

export async function googleLogin(body: GoogleLoginRequest): Promise<OtpChallenge> {
  return (await request<OtpChallenge>("/auth/google", { method: "POST", body, auth: false })).data;
}

export async function googleRegisterAdmin(body: GoogleRegisterRequest): Promise<RegisteredAdmin> {
  return (
    await request<RegisteredAdmin>("/admins/register/google", { method: "POST", body, auth: false })
  ).data;
}
