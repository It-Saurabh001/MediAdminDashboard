// Sign-in and account state pages (endpoints in response.md).
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import appIcon from "@/assets/app-icon.png";
import { GoogleButton } from "@/components/google-button";
import { ApiError, errorText, request, saveSession, type AppConfig, type Session } from "@/lib/api";
import { googleErrorMessage, googleLogin, googleRegisterAdmin } from "@/lib/google-auth";

export const authScreens = [
  "Splash",
  "Login",
  "Verify OTP",
  "Forgot password",
  "Reset password",
  "Create account",
  "Account blocked",
] as const;

export type AuthScreen = (typeof authScreens)[number];

type Props = {
  screen: AuthScreen;
  notice: string;
  go: (next: AuthScreen | "Dashboard", message?: string) => void;
};

type ContentProps = {
  screen: AuthScreen;
  go: (next: AuthScreen | "Dashboard", message?: string, isError?: boolean) => void;
  pending: Pending;
  setPending: (next: Pending) => void;
};

/** The account waiting for its OTP, or the email a reset code was sent to. */
type Pending = { accountId?: string; email?: string };

function Field({
  label,
  id,
  ...input
}: { label: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} required {...input} />
    </div>
  );
}

function PasswordField({
  label,
  id,
  ...input
}: { label: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-field">
        <input id={id} name={id} required {...input} type={visible ? "text" : "password"} />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible(!visible)}
        >
          <Icon size={18} />
        </button>
      </div>
    </div>
  );
}

/** Six boxes drawn over one real input, so paste, autofill and screen readers keep working. */
function OtpField({ label, autoFocus = false }: { label: string; autoFocus?: boolean }) {
  const [code, setCode] = useState("");
  return (
    <div className="otp-field">
      <label htmlFor="otp">{label}</label>
      <div className="otp-boxes">
        {Array.from({ length: 6 }, (_, index) => (
          <span key={index} aria-hidden data-active={index === Math.min(code.length, 5)}>
            {code[index]}
          </span>
        ))}
        <input
          id="otp"
          name="otp"
          required
          autoFocus={autoFocus}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          title="Enter all 6 digits"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          onSelect={(event) => {
            // The caret is invisible, so keep it after the last digit.
            const input = event.currentTarget;
            const end = input.value.length;
            if (input.selectionStart === input.selectionEnd && input.selectionEnd !== end)
              input.setSelectionRange(end, end);
          }}
        />
      </div>
    </div>
  );
}

function AuthForm({
  onSubmit,
  children,
}: {
  onSubmit: (data: FormData) => Promise<void>;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    await onSubmit(new FormData(event.currentTarget));
    setBusy(false);
  };
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} aria-busy={busy} className="flex flex-col gap-4">
        {children}
      </fieldset>
    </form>
  );
}

function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section>
      <h1 className="auth-title">{title}</h1>
      <p className="auth-description">{description}</p>
      {children}
    </section>
  );
}

function AuthContent({ screen, go, pending, setPending }: ContentProps) {
  const config = useQuery({
    queryKey: ["/app-config"],
    queryFn: () => request<AppConfig>("/app-config", { auth: false }),
    enabled: screen === "Create account",
  });
  const signup = config.data?.data.admin_signup;
  const backToLogin = (
    <Button variant="ghost" size="sm" type="button" onClick={() => go("Login")}>
      <ArrowLeft size={14} />
      Back to sign in
    </Button>
  );

  const fail = (error: unknown, google = false) => {
    const code = error instanceof ApiError ? error.code : "";
    const next =
      code === "ACCOUNT_BLOCKED"
        ? "Account blocked"
        : code === "ADMIN_ACCOUNT_NOT_REGISTERED"
          ? "Create account"
          : screen;
    go(next, google ? googleErrorMessage(error) : errorText(error), true);
  };
  const attempt = async (task: () => Promise<void>, google = false) => {
    try {
      await task();
    } catch (error) {
      fail(error, google);
    }
  };
  const post = <T,>(path: string, body: object) =>
    request<T>(path, { method: "POST", body, auth: false });
  const text = (data: FormData, key: string) => String(data.get(key) ?? "").trim();

  const signIn = (data: FormData) =>
    attempt(async () => {
      const result = await post<{ account_id: string }>("/auth/login", {
        email: text(data, "email"),
        password: data.get("password"),
        account_type: "admin",
      });
      setPending({ accountId: result.data.account_id });
      go("Verify OTP", "A 6-digit code was sent to your email.");
    });
  const verify = (data: FormData) =>
    attempt(async () => {
      const result = await post<Session>("/auth/verify-otp", {
        account_id: pending.accountId,
        otp: text(data, "otp"),
        account_type: "admin",
      });
      saveSession(result.data);
      go("Dashboard", "Signed in successfully.");
    });
  const requestReset = (data: FormData) =>
    attempt(async () => {
      const email = text(data, "email");
      await post("/auth/password-reset/request", { email, account_type: "admin" });
      setPending({ email });
      go("Reset password", "If the account exists, a reset code was sent.");
    });
  const resetPassword = (data: FormData) =>
    attempt(async () => {
      if (data.get("new-password") !== data.get("confirm-password"))
        return go("Reset password", "Passwords do not match.", true);
      await post("/auth/password-reset/confirm", {
        email: text(data, "email"),
        otp: text(data, "otp"),
        new_password: data.get("new-password"),
        account_type: "admin",
      });
      go("Login", "Password updated. Sign in with your new password.");
    });
  const register = (data: FormData) =>
    attempt(async () => {
      const body = new FormData();
      for (const [field, key] of [
        ["name", "name"],
        ["email", "email"],
        ["phone", "phone_number"],
        ["password", "password"],
        ["signup-code", "signup_code"],
      ] as const) {
        const value = field === "password" ? String(data.get(field) ?? "") : text(data, field);
        if (value) body.set(key, value);
      }
      const image = data.get("image");
      if (image instanceof File && image.size) body.set("image", image);
      const result = await post<{ is_approved: boolean }>("/admins/register", body);
      go(
        "Login",
        result.data.is_approved
          ? "Account created. You can sign in now."
          : "Account created. Awaiting approval from an administrator.",
      );
    });
  const signInWithGoogle = (idToken: string) =>
    attempt(async () => {
      const challenge = await googleLogin({ id_token: idToken, account_type: "admin" });
      setPending({ accountId: challenge.account_id });
      go("Verify OTP", "A 6-digit code was sent to your Google email.");
    }, true);
  const signUpWithGoogle = (idToken: string) =>
    attempt(async () => {
      const value = (id: string) =>
        (document.getElementById(id) as HTMLInputElement | null)?.value.trim() ?? "";
      const signupCode = value("signup-code");
      const phone = value("phone");
      const admin = await googleRegisterAdmin({
        id_token: idToken,
        ...(signupCode ? { signup_code: signupCode } : {}),
        ...(phone ? { phone_number: phone } : {}),
      });
      go(
        "Login",
        admin.is_approved
          ? "Account created. You can sign in now."
          : "Account created. Awaiting approval from an administrator.",
      );
    }, true);

  switch (screen) {
    case "Splash":
      return null;
    case "Login":
      return (
        <AuthCard title="Welcome back" description="Sign in to your admin account.">
          <AuthForm onSubmit={signIn}>
            <Field
              label="Email address"
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
            />
            <PasswordField
              label="Password"
              id="password"
              autoComplete="current-password"
              placeholder="Your password"
            />
            <Button
              variant="link"
              size="sm"
              type="button"
              className="self-end"
              onClick={() => go("Forgot password")}
            >
              Forgot password?
            </Button>
            <Button type="submit">
              <ShieldCheck size={15} />
              Sign in
            </Button>
            <div className="auth-divider">or</div>
            <GoogleButton
              text="signin_with"
              onToken={signInWithGoogle}
              onError={(message) => go("Login", message, true)}
            />
            <Button variant="ghost" size="sm" type="button" onClick={() => go("Create account")}>
              New administrator? Create account
            </Button>
          </AuthForm>
        </AuthCard>
      );
    case "Verify OTP":
      return (
        <AuthCard
          title="Verify your sign in"
          description="Enter the code sent to your email. It expires in 5 minutes."
        >
          <AuthForm onSubmit={verify}>
            <OtpField label="6-digit code" autoFocus />
            <Button type="submit">
              <Check size={15} />
              Verify and continue
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              No code? Go back and sign in again.
            </p>
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Forgot password":
      return (
        <AuthCard
          title="Forgot password"
          description="We’ll email a reset code if the account exists."
        >
          <AuthForm onSubmit={requestReset}>
            <Field
              label="Email address"
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
            />
            <Button type="submit">
              <KeyRound size={15} />
              Send reset code
            </Button>
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Reset password":
      return (
        <AuthCard
          title="Reset password"
          description="Enter the reset code and choose a new password."
        >
          <AuthForm onSubmit={resetPassword}>
            <Field
              label="Email address"
              id="email"
              type="email"
              defaultValue={pending.email}
              autoComplete="email"
              placeholder="name@example.com"
            />
            <OtpField label="Reset code" />
            <PasswordField
              label="New password"
              id="new-password"
              autoComplete="new-password"
              minLength={8}
              placeholder="At least 8 characters"
            />
            <PasswordField
              label="Confirm new password"
              id="confirm-password"
              autoComplete="new-password"
              minLength={8}
              placeholder="Repeat new password"
            />
            <Button type="submit">
              <Check size={15} />
              Update password
            </Button>
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Create account":
      return (
        <AuthCard
          title="Create admin account"
          description="New administrators need approval before signing in."
        >
          <AuthForm onSubmit={register}>
            <Field label="Full name" id="name" autoComplete="name" placeholder="Full name" />
            <Field
              label="Email address"
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
            />
            <Field
              label="Phone number (optional)"
              id="phone"
              type="tel"
              autoComplete="tel"
              required={false}
              placeholder="+91 98765 43210"
            />
            <PasswordField
              label="Password"
              id="password"
              autoComplete="new-password"
              minLength={8}
              placeholder="At least 8 characters"
            />
            {signup?.code_required && (
              <Field
                label="Signup code"
                id="signup-code"
                autoComplete="off"
                placeholder="Signup code"
              />
            )}
            <Field
              label="Profile photo (optional)"
              id="image"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required={false}
            />
            <Button type="submit" disabled={signup?.enabled === false}>
              <Check size={15} />
              Create account
            </Button>
            {signup?.enabled === false && (
              <p className="text-center text-xs text-muted-foreground">
                New admin signup is turned off.
              </p>
            )}
            <p className="text-center text-xs text-muted-foreground">
              Or use Google: only the phone number and signup code above are sent.
            </p>
            <GoogleButton
              text="signup_with"
              onToken={signUpWithGoogle}
              onError={(message) => go("Create account", message, true)}
            />
            {backToLogin}
          </AuthForm>
        </AuthCard>
      );
    case "Account blocked":
      return (
        <AuthCard
          title="Account blocked"
          description="Your administrator account is blocked or disabled. Contact the pharmacy owner for access."
        >
          <div className="flex flex-col items-center gap-4">
            <span className="stat-icon rose">
              <ShieldAlert size={16} />
            </span>
            <Button variant="destructive" onClick={() => go("Login")}>
              <LogOut size={14} />
              Log out
            </Button>
          </div>
        </AuthCard>
      );
  }
}

export function AuthPage({ screen, notice, go }: Props) {
  const [pending, setPending] = useState<Pending>({});
  const [isError, setIsError] = useState(false);
  // A reload loses the pending sign-in, so there is nothing to verify.
  const shown = screen === "Verify OTP" && !pending.accountId ? "Login" : screen;

  if (shown === "Splash") {
    return (
      <main className="auth-splash" role="status" aria-label="Loading">
        <img src={appIcon} alt="SKPharma" />
      </main>
    );
  }
  return (
    <div className="auth-shell">
      <aside className="auth-brand">
        <img src={appIcon} alt="" />
        <p className="auth-brand-name">SKPharma</p>
        <p>Stock, orders and sales for your pharmacy, in one place.</p>
      </aside>
      <main className="auth-main">
        <div className="auth-panel">
          {notice && (
            <div className="auth-notice" data-error={isError} role={isError ? "alert" : "status"}>
              {notice}
            </div>
          )}
          {/* key resets typed values when moving between forms */}
          <AuthContent
            key={shown}
            screen={shown}
            go={(next, message, error = false) => {
              setIsError(error);
              go(next, message);
            }}
            pending={pending}
            setPending={setPending}
          />
        </div>
      </main>
    </div>
  );
}
