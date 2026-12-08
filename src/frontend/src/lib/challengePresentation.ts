export function challengeDay(day: string): Date | null {
  const date = /^\d+$/.test(day)
    ? new Date(Number(day) * 86400000)
    : /^\d{4}-\d{2}-\d{2}$/.test(day)
      ? new Date(`${day}T00:00:00Z`)
      : null;
  return date && Number.isFinite(date.getTime()) ? date : null;
}

export function challengeDateLabel(day: string): string {
  const date = challengeDay(day);
  if (!date) return "Date unavailable";
  const n = date.getUTCDate();
  const suffix =
    n % 100 >= 11 && n % 100 <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ??
        "th");
  const months = [
    "Jan.",
    "Feb.",
    "Mar.",
    "Apr.",
    "May",
    "Jun.",
    "Jul.",
    "Aug.",
    "Sep.",
    "Oct.",
    "Nov.",
    "Dec.",
  ];
  return `${months[date.getUTCMonth()]} ${n}${suffix}, ${date.getUTCFullYear()}`;
}

export function isDailyExpired(
  challenge: { kind?: string; day?: string; finished: boolean },
  now = new Date(),
): boolean {
  const date = challenge.day ? challengeDay(challenge.day) : null;
  return (
    !challenge.finished &&
    challenge.kind === "daily" &&
    date !== null &&
    date.getTime() + 86400000 <= now.getTime()
  );
}

export function nextDailyReset(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
}

export function dailyResetLabel(reset: Date, now: Date): string {
  const day =
    reset.toDateString() === now.toDateString() ? "Today" : "Tomorrow";
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(reset);
  return `${day} at ${time}`;
}

export function challengeProgress(
  challenge: {
    finished: boolean;
    solved: boolean;
    guesses: unknown[];
    kind?: string;
    day?: string;
  },
  now = new Date(),
): { status: string; action: string; guesses: string } {
  const count = challenge.guesses.length;
  return {
    status: isDailyExpired(challenge, now)
      ? "Expired"
      : challenge.finished
        ? challenge.solved
          ? "Solved"
          : "Not solved"
        : count > 0
          ? "In progress"
          : "Not started",
    action: isDailyExpired(challenge, now)
      ? "View puzzle"
      : challenge.finished
        ? "View results"
        : count > 0
          ? "Continue"
          : "Start",
    guesses: `${count} of 6 guesses used`,
  };
}
