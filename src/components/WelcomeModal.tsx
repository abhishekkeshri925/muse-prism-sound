import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Music2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { setProfile, getProfile } from "@/lib/user-profile";
import { cn } from "@/lib/utils";

type Mode = "first-visit" | "edit-name";

type Props = {
  open: boolean;
  mode?: Mode;
  onClose: () => void;
};

export function WelcomeModal({ open, mode = "first-visit", onClose }: Props) {
  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState("");
  const [closing, setClosing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setClosing(false);
    const existing = getProfile();
    setName(existing?.name ?? "");
    // Focus shortly after open animation begins
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mode === "edit-name") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode]);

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
    setTimeout(() => {
      onClose();
    }, 200);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setProfile({ name: trimmed });
    handleClose();
  };

  const handleSkip = () => {
    setProfile({ name: null });
    handleClose();
  };

  if (!mounted || !open) return null;

  const node = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === "first-visit" ? "Welcome" : "Edit name"}
      className="fixed inset-0 z-[120] flex items-center justify-center px-4"
      style={{
        opacity: closing ? 0 : 1,
        transition: "opacity 200ms ease-out",
      }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-background/80 backdrop-blur-xl" aria-hidden />
      <div
        className="absolute inset-0 opacity-80"
        aria-hidden
        style={{
          background:
            "radial-gradient(circle at 30% 25%, color-mix(in oklab, var(--primary) 35%, transparent) 0%, transparent 55%), radial-gradient(circle at 75% 80%, color-mix(in oklab, var(--primary) 22%, transparent) 0%, transparent 60%)",
        }}
      />

      {/* Modal card */}
      <form
        onSubmit={handleSubmit}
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
            {mode === "first-visit" ? (
              <Sparkles className="h-6 w-6 text-primary-foreground" />
            ) : (
              <Music2 className="h-6 w-6 text-primary-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-widest text-primary">
              {mode === "first-visit" ? "Welcome to Resonance" : "Update profile"}
            </div>
            <h2 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
              {mode === "first-visit" ? "What should we call you?" : "Edit your name"}
            </h2>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {mode === "first-visit"
            ? "We'll use your name for personal greetings as you listen. It stays on this device — nothing leaves your browser."
            : "Change how Resonance greets you. Saved locally on this device."}
        </p>

        <div className="mt-5">
          <Input
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={40}
            className="h-11 rounded-xl border-border bg-background/60 text-base"
          />
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          {mode === "first-visit" ? (
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Skip for now
            </button>
          ) : (
            <button
              type="button"
              onClick={handleClose}
              className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Cancel
            </button>
          )}
          <Button
            type="submit"
            disabled={!name.trim()}
            className="h-11 rounded-xl px-6"
          >
            {mode === "first-visit" ? "Continue" : "Save"}
          </Button>
        </div>
      </form>
    </div>
  );

  return createPortal(node, document.body);
}