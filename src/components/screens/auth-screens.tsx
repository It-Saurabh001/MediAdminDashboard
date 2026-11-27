// Sign-in and account state pages. Values are hardcoded until the API is connected
// (see response.md for the endpoints each form will call).
import type { FormEvent, InputHTMLAttributes, ReactNode } from "react";
import { ArrowLeft, Check, Download, KeyRound, LogOut, ShieldAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import appIcon from "@/assets/app-icon.png";
import { GoogleButton } from "@/components/google-button";
import { AuthApiError, googleErrorMessage, googleLogin, googleRegisterAdmin } from "@/lib/google-auth";

export const authScreens = [
  "Splash", "Login", "Verify OTP", "Forgot password", "Reset password",
  "Create account", "Account blocked", "Update required",
] as const;

export type AuthScreen = (typeof authScreens)[number];

type Props = {
  screen: AuthScreen;
  notice: string;
  go: (next: AuthScreen | "Dashboard", message?: string) => void;
};

function Field({ label, id, ...input }: { label: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} required {...input} />
    </div>
  );
}

function AuthForm({ onSubmit, children }: { onSubmit: (data: FormData) => void; children: ReactNode }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  };
  return <form className="flex flex-col gap-3" onSubmit={submit}>{children}</form>;
}

function AuthCard({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <section className="panel w-full max-w-md">
      <div className="panel-body detail-card">
        <h1 className="detail-title mb-1">{title}</h1>
        <p className="mb-5 text-xs text-muted-foreground">{description}</p>
        {children}
      </div>
    </section>
  );
}

function AuthContent({ screen, go }: Omit<Props, "notice">) {
  const backToLogin = (
    <Button variant="ghost" size="sm" type="button" onClick={() => go("Login")}>
      <ArrowLeft size={14} />Back to sign in
    </Button>
  );

  const fail = (error: unknown) => {
    const code = error instanceof AuthApiError ? error.code : "";
    const next = code === "ACCOUNT_BLOCKED" ? "Account blocked" : code === "ADMIN_ACCOUNT_NOT_REGISTERED" ? "Create account" : screen;
    go(next, googleErrorMessage(error));
  };
  const signInWithGoogle = async (idToken: string) => {
    try {
      await googleLogin({ id_token: idToken, account_type: "admin" });
      go("Verify OTP", "A 6-digit code was sent to your Google email.");
    } catch (error) {
      fail(error);
    }
  };
  const signUpWithGoogle = async (idToken: string) => {
    const value = (id: string) => (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? "";
    const signupCode = value("signup-code");
    const phone = value("phone");
    try {
      const admin = await googleRegisterAdmin({
        id_token: idToken,
        ...(signupCode ? { signup_code: signupCode } : {}),
        ...(phone ? { phone_number: phone } : {}),
      });
      go("Login", admin.is_approved ? "Account created. You can sign in now." : "Account created. Awaiting approval from an administrator.");
    } catch (error) {
      fail(error);
    }
  };

  switch (screen) {
    case "Splash":
      return (
        <AuthCard title="GreenShield Pharmacy" description="Loading your pharmacy workspace…">
          <div className="flex justify-center">
            <span className="size-8 animate-spin rounded-full border-2 border-border border-t-primary" role="status" aria-label="Loading" />
          </div>
        </AuthCard>
      );
    case "Login":
      return (
        <AuthCard title="Admin sign in" description="Sign in to manage your pharmacy.">
          <AuthForm onSubmit={() => go("Verify OTP", "A 6-digit code was sent to your email.")}>
            <Field label="Email address" id="email" type="email" autoComplete="email" placeholder="ananya@greenshield.in" />
            <Field label="Password" id="password" type="password" autoComplete="current-password" placeholder="Your password" />
            <Button variant="link" size="sm" type="button" className="self-end" onClick={() => go("Forgot password")}>Forgot password?</Button>
            <Button type="submit"><ShieldCheck size={15} />Sign in</Button>
            <GoogleButton text="signin_with" onToken={signInWithGoogle} onError={(message) => go("Login", message)} />
            <Button variant="ghost" size="sm" type="button" onClick={() => go("Create account")}>New administrator? Create account</Button>
          </AuthForm>
        </AuthCard>
      );
    case "Verify OTP":
      return (
        <AuthCard title="Verify your sign in" description="Enter the code sent to your email. It expires in 5 minutes.">
          <AuthForm onSubmit={() => go("Dashboard", "Signed in successfully.")}>
            <Field label="6-digit code" id="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" />
            <Button type="submit"><Check size={15} />Verify and continue</Button>
            <Button variant="outline" type="button" onClick={() => go("Verify OTP", "A new code was sent to your email.")}>Resend code</Button>
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Forgot password":
      return (
        <AuthCard title="Forgot password" description="We’ll email a reset code if the account exists.">
          <AuthForm onSubmit={() => go("Reset password", "If the account exists, a reset code was sent.")}>
            <Field label="Email address" id="email" type="email" autoComplete="email" placeholder="ananya@greenshield.in" />
            <Button type="submit"><KeyRound size={15} />Send reset code</Button>
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Reset password":
      return (
        <AuthCard title="Reset password" description="Enter the reset code and choose a new password.">
          <AuthForm onSubmit={(data) => data.get("new-password") === data.get("confirm-password")
            ? go("Login", "Password updated. Sign in with your new password.")
            : go("Reset password", "Passwords do not match.")}>
            <Field label="Email address" id="email" type="email" autoComplete="email" placeholder="ananya@greenshield.in" />
            <Field label="Reset code" id="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" />
            <Field label="New password" id="new-password" type="password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" />
            <Field label="Confirm new password" id="confirm-password" type="password" autoComplete="new-password" minLength={8} placeholder="Repeat new password" />
            <Button type="submit"><Check size={15} />Update password</Button>
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Create account":
      return (
        <AuthCard title="Create admin account" description="New administrators need approval before signing in.">
          <AuthForm onSubmit={() => go("Login", "Account created. Awaiting approval from an administrator.")}>
            <Field label="Full name" id="name" autoComplete="name" placeholder="Full name" />
            <Field label="Email address" id="email" type="email" autoComplete="email" placeholder="name@greenshield.in" />
            <Field label="Phone number (optional)" id="phone" type="tel" autoComplete="tel" required={false} placeholder="+91 98765 43210" />
            <Field label="Password" id="password" type="password" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" />
            <Field label="Signup code (if provided)" id="signup-code" required={false} autoComplete="off" placeholder="Signup code" />
            <Field label="Profile photo (optional)" id="image" type="file" accept="image/jpeg,image/png,image/webp" required={false} />
            <Button type="submit"><Check size={15} />Create account</Button>
            <p className="text-center text-xs text-muted-foreground">Or use Google: only the phone number and signup code above are sent.</p>
            <GoogleButton text="signup_with" onToken={signUpWithGoogle} onError={(message) => go("Create account", message)} />
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Account blocked":
      return (
        <AuthCard title="Account blocked" description="Your administrator account is blocked or disabled. Contact the pharmacy owner for access.">
          <div className="flex flex-col items-center gap-4">
            <span className="stat-icon rose"><ShieldAlert size={16} /></span>
            <Button variant="destructive" onClick={() => go("Login")}><LogOut size={14} />Log out</Button>
          </div>
        </AuthCard>
      );
    case "Update required":
      return (
        <AuthCard title="Update required" description="This version is no longer supported. Reload to get the latest version.">
          <div className="flex justify-center">
            <Button onClick={() => window.location.reload()}><Download size={15} />Reload app</Button>
          </div>
        </AuthCard>
      );
  }
}

export function AuthPage({ screen, notice, go }: Props) {
  return (
    <div className="app-shell">
      <main className="flex min-h-svh flex-col items-center justify-center gap-5 px-4 py-8">
        <div className="brand-lockup">
          <img src={appIcon} alt="GreenShield Pharmacy" className="brand-logo" />
          <div><div className="brand-name">GreenShield</div><div className="brand-subtitle">PHARMACY ADMIN</div></div>
        </div>
        {notice && <div className="w-full max-w-md rounded-lg border border-border bg-green-soft px-3 py-2 text-xs text-foreground" role="status">{notice}</div>}
        {/* key resets typed values when moving between forms */}
        <AuthContent key={screen} screen={screen} go={go} />
      </main>
    </div>
  );
}
