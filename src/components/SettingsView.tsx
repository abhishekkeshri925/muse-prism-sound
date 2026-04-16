import { useState } from "react";
import { Eye, EyeOff, Save, Trash2 } from "lucide-react";
import { usePlayer } from "@/lib/player-context";

export function SettingsView() {
  const { config, setConfig, setSongs, setLibraryError, setView } = usePlayer();
  const [baseUrl, setBaseUrl] = useState(config?.baseUrl ?? "");
  const [username, setUsername] = useState(config?.username ?? "");
  const [password, setPassword] = useState(config?.password ?? "");
  const [showPwd, setShowPwd] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!baseUrl || !username || !password) return;
    setConfig({ baseUrl: baseUrl.trim(), username: username.trim(), password });
    setSongs([]);
    setLibraryError(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    setTimeout(() => setView("library"), 600);
  };

  const disconnect = () => {
    setConfig(null);
    setSongs([]);
    setBaseUrl("");
    setUsername("");
    setPassword("");
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto scrollbar-thin">
      <header className="px-10 pb-6 pt-10">
        <div className="text-xs font-semibold uppercase tracking-widest text-primary">
          Connection
        </div>
        <h1 className="font-display text-4xl font-bold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect to your Subsonic-compatible music server (Navidrome, Airsonic, Gonic, etc.).
        </p>
      </header>

      <form onSubmit={save} className="mx-10 max-w-xl space-y-5 pb-32">
        <Field label="Server URL" hint="The publicly reachable URL of your music server">
          <input
            type="url"
            required
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://music.example.com"
            className="w-full rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm outline-none transition focus:border-primary"
          />
        </Field>

        <Field label="Username">
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            className="w-full rounded-xl border border-border bg-surface-elevated px-4 py-3 text-sm outline-none transition focus:border-primary"
          />
        </Field>

        <Field label="Password">
          <div className="relative">
            <input
              type={showPwd ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="w-full rounded-xl border border-border bg-surface-elevated px-4 py-3 pr-12 text-sm outline-none transition focus:border-primary"
            />
            <button
              type="button"
              onClick={() => setShowPwd((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPwd ? "Hide password" : "Show password"}
            >
              {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>

        <div className="rounded-xl border border-border bg-surface/60 p-4 text-xs text-muted-foreground">
          Credentials are stored only in this browser's local storage and used to fetch your music
          through a server-side proxy. They are never persisted on our servers.
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            <Save className="h-4 w-4" />
            {saved ? "Saved!" : "Save & Connect"}
          </button>
          {config && (
            <button
              type="button"
              onClick={disconnect}
              className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
            >
              <Trash2 className="h-4 w-4" />
              Disconnect
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-sm font-semibold">{label}</span>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </label>
  );
}
