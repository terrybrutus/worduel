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
  return date
    ? new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(date)
    : "Date unavailable";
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

export function challengeProgress(challenge: {
  finished: boolean;
  solved: boolean;
  guesses: unknown[];
}): { status: string; action: string; guesses: string } {
  const count = challenge.guesses.length;
  return {
    status: challenge.finished
      ? challenge.solved
        ? "Solved"
        : "Not solved"
      : count > 0
        ? "In progress"
        : "Not started",
    action: challenge.finished
      ? "View results"
      : count > 0
        ? "Continue"
        : "Start",
    guesses: `${count} of 6 guesses used`,
  };
}
