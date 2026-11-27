// Official Google Identity Services button. Hands the Google ID token to `onToken`.
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { GOOGLE_CLIENT_ID } from "@/lib/google-auth";

type GoogleIdentity = {
  initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
  renderButton: (parent: HTMLElement, options: Record<string, string | number>) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdentity } };
  }
}

const SCRIPT_URL = "https://accounts.google.com/gsi/client";

function loadScript(onReady: () => void, onError: () => void) {
  if (window.google) {
    onReady();
    return () => {};
  }
  let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_URL}"]`);
  if (!script) {
    script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    document.head.appendChild(script);
  }
  const element = script;
  const failed = () => {
    element.remove(); // lets the next visit retry
    onError();
  };
  element.addEventListener("load", onReady);
  element.addEventListener("error", failed);
  return () => {
    element.removeEventListener("load", onReady);
    element.removeEventListener("error", failed);
  };
}

export function GoogleButton({
  text,
  onToken,
  onError,
}: {
  text: "signin_with" | "signup_with";
  onToken: (idToken: string) => void;
  onError: (message: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  // Google keeps the first callback, so route it through a ref to the latest handlers.
  const handlers = useRef({ onToken, onError });
  handlers.current = { onToken, onError };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    return loadScript(
      () => {
        const google = window.google?.accounts.id;
        const parent = container.current;
        if (!google || !parent) return;
        google.initialize({ client_id: GOOGLE_CLIENT_ID, callback: ({ credential }) => handlers.current.onToken(credential) });
        parent.replaceChildren();
        google.renderButton(parent, { type: "standard", theme: "outline", size: "large", text, width: Math.min(parent.clientWidth || 320, 400) });
      },
      () => handlers.current.onError("Could not load Google sign-in. Check your connection."),
    );
  }, [text]);

  if (!GOOGLE_CLIENT_ID) {
    return (
      <Button variant="outline" type="button" onClick={() => onError("Set VITE_GOOGLE_WEB_CLIENT_ID in .env.local to enable Google sign-in.")}>
        {text === "signup_with" ? "Sign up with Google" : "Continue with Google"}
      </Button>
    );
  }
  return <div ref={container} className="flex min-h-10 justify-center" />;
}
