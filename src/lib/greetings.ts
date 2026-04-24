import { setProfile } from "@/lib/user-profile";

type Tag = "morning" | "afternoon" | "evening" | "any";

type Greeting = { template: string; tag: Tag };

const POOL: Greeting[] = [
  { template: "Good morning, {name} ☀️", tag: "morning" },
  { template: "Good afternoon, {name}", tag: "afternoon" },
  { template: "Good evening, {name} 🌙", tag: "evening" },
  { template: "Welcome back, {name}", tag: "any" },
  { template: "Hey {name}, ready to vibe?", tag: "any" },
  { template: "What's on tonight, {name}?", tag: "evening" },
  { template: "Glad you're here, {name}", tag: "any" },
  { template: "Let's find your sound, {name}", tag: "any" },
  { template: "Hello again, {name} 🎧", tag: "any" },
  { template: "The stage is yours, {name}", tag: "any" },
  { template: "Tune in, {name}", tag: "any" },
  { template: "Press play, {name}", tag: "any" },
  { template: "Easy listening ahead, {name}", tag: "any" },
];

function timeTag(hour: number): Tag {
  if (hour < 12) return "morning";
  if (hour < 18) return "afternoon";
  return "evening";
}

function render(template: string, name: string | null): string {
  const trimmed = name?.trim();
  if (trimmed) return template.replace("{name}", trimmed);
  // strip ", {name}" or " {name}" gracefully
  return template
    .replace(/,?\s*\{name\}/g, "")
    .replace(/\s+([?!.,])/g, "$1")
    .trim();
}

export function pickGreeting(
  name: string | null,
  lastIndex: number,
): { text: string; index: number } {
  const now = new Date();
  const tag = timeTag(now.getHours());

  const eligible = POOL.map((g, i) => ({ g, i })).filter(
    ({ g }) => g.tag === "any" || g.tag === tag,
  );

  // Avoid repeating the last greeting if we have alternatives
  const candidates =
    eligible.length > 1 ? eligible.filter(({ i }) => i !== lastIndex) : eligible;

  const choice = candidates[Math.floor(Math.random() * candidates.length)];
  return { text: render(choice.g.template, name), index: choice.i };
}

/** Picks a greeting and persists the new index so subsequent launches differ. */
export function getGreeting(name: string | null, lastIndex: number): string {
  const { text, index } = pickGreeting(name, lastIndex);
  setProfile({ lastGreetingIndex: index });
  return text;
}