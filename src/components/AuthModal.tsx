import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, LogIn, Mail, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { friendlyAuthError, useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";

type Tab = "signin" | "signup";

type Props = {
  open: boolean;
  initialTab?: Tab;
  onClose: () => void;
};

export function AuthModal({ open, initialTab = "signin", onClose }: Props) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"google" | "email" | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setClosing(false);
    setError(null);
    setBusy(null);
    setTab(initialTab);
    const t = setTimeout(() => emailRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const handleClose = () => {
    setClosing(true);
    setTimeout(() => onClose(), 200);
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy("google");
    try {
      await signInWithGoogle();
      handleClose();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(null);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) return;
    setBusy("email");
    try {
      if (tab === "signin") {
        await signInWithEmail(email.trim(), password);
      } else {
        await signUpWithEmail(email.trim(), password, displayName.trim() || undefined);
      }
      handleClose();
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(null);
    }
  };

  if (!mounted || !open) return null;

  const node = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tab === "signin" ? "Sign in" : "Create account"}
      className="fixed inset-0 z-[120] flex items-center justify-center px-4"
      style={{ opacity: closing ? 0 : 1, transition: "opacity 200ms ease-out" }}
    >
      <div
        className="absolute inset-0 bg-background/80 backdrop-blur-xl"
        aria-hidden
        onClick={handleClose}
      />
      <div
        className="absolute inset-0 opacity-80 pointer-events-none"
        aria-hidden
        style={{
          background:
            "radial-gradient(circle at 30% 25%, color-mix(in oklab, var(--primary) 35%, transparent) 0%, transparent 55%), radial-gradient(circle at 75% 80%, color-mix(in oklab, var(--primary) 22%, transparent) 0%, transparent 60%)",
        }}
      />

      <form
        onSubmit={handleEmailSubmit}
        className={cn(
          "relative z-10 w-full max-w-md rounded-3xl border border-border/60 bg-surface/90 p-6 shadow-2xl backdrop-blur-2xl sm:p-8",
          closing ? "animate-scale-out" : "animate-scale-in",
        )}
        style={{ boxShadow: "var(--shadow-dock, 0 30px 80px -20px rgba(0,0,0,0.6))" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{
              background:
                "linear-gradient(135deg, var(--primary), oklch(var(--accent-l) var(--accent-c) calc(var(--accent-h) + 40)))",
            }}
          >
            {tab === "signin" ? (
              <LogIn className="h-6 w-6 text-primary-foreground" />
            ) : (
              <UserPlus className="h-6 w-6 text-primary-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-primary">
              Resonance
            </div>
            <h2 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              {tab === "signin" ? "Welcome back" : "Create your account"}
            </h2>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-5 flex gap-1 rounded-xl bg-background/60 p-1">
          {(["signin", "signup"] as Tab[]).map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => {
                setTab(t);
                setError(null);
              }}
              className={cn(
                "flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                tab === t
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        {/* Google */}
        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy !== null}
          className="mt-4 flex w-full items-center justify-center gap-3 rounded-xl border border-border bg-background/60 px-4 py-3 text-sm font-semibold transition hover:bg-white/5 disabled:opacity-60"
        >
          {busy === "google" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <GoogleIcon className="h-4 w-4" />
          )}
          Continue with Google
        </button>

        {/* Divider */}
        <div className="my-4 flex items-center gap-3 text-[10px] uppercase tracking-widest text-muted-foreground/60">
          <div className="h-px flex-1 bg-border" />
          or with email
          <div className="h-px flex-1 bg-border" />
        </div>

        {/* Display name (signup only) */}
        {tab === "signup" && (
          <div className="mb-3">
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Display name
            </label>
            <Input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              maxLength={40}
              className="h-11 rounded-xl border-border bg-background/60 text-base"
            />
          </div>
        )}

        <div className="mb-3">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Email
          </label>
          <Input
            ref={emailRef}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            className="h-11 rounded-xl border-border bg-background/60 text-base"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Password
          </label>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={tab === "signup" ? "At least 6 characters" : "••••••••"}
            autoComplete={tab === "signin" ? "current-password" : "new-password"}
            className="h-11 rounded-xl border-border bg-background/60 text-base"
          />
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Continue as guest
          </button>
          <Button
            type="submit"
            disabled={busy !== null || !email.trim() || !password}
            className="h-11 rounded-xl px-6"
          >
            {busy === "email" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            {tab === "signin" ? "Sign in" : "Create account"}
          </Button>
        </div>
      </form>
    </div>
  );

  return createPortal(node, document.body);
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.5 29.3 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5c10.7 0 19.5-7.7 19.5-19.5 0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.7 19 12.5 24 12.5c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34.1 6.5 29.3 4.5 24 4.5 16.3 4.5 9.7 8.9 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 43.5c5.2 0 9.9-1.9 13.5-5.1l-6.2-5.2C29.2 34.7 26.7 35.5 24 35.5c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.6 39.1 16.3 43.5 24 43.5z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.1 5.6l6.2 5.2c-.4.4 6.6-4.8 6.6-14.8 0-1.2-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}