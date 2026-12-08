import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Copy,
  Link,
  Send,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { GameMode, type Guess } from "../backend";
import { AppButton } from "../components/AppButton";
import { GamePreferences } from "../components/GamePreferences";
import { Keyboard } from "../components/Keyboard";
import { LearningRecap } from "../components/LearningRecap";
import { TileGrid } from "../components/TileGrid";
import { useAuth } from "../hooks/useAuth";
import {
  challengeDateLabel,
  challengeDay,
  challengeProgress,
  dailyResetLabel,
  isDailyExpired,
  nextDailyReset,
} from "../lib/challengePresentation";
import { localCall, localInviteOrigin } from "../lib/localBackend";
import { userErrorMessage } from "../lib/requestError";

interface Challenge {
  id: string;
  kind: "daily" | "replay";
  day: string;
  wordLength: number;
  guesses: Guess[];
  finished: boolean;
  solved: boolean;
  answer?: string;
  streak: number;
  scores: Array<{
    username: string;
    isYou: boolean;
    solved: boolean;
    guesses: number;
  }>;
}
const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border px-4 py-2 font-semibold";

export function Challenges() {
  const { sessionToken } = useAuth();
  const navigate = useNavigate();
  const [length, setLength] = useState(5);
  const [starting, setStarting] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const pending = useRef(false);
  const busy = starting !== null;
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const recent = useQuery({
    queryKey: ["local-challenges", sessionToken],
    queryFn: () => localCall<Challenge[]>("listChallenges"),
    retry: false,
    staleTime: 0,
    enabled: Boolean(sessionToken),
  });
  const reset = nextDailyReset(now);
  const today = recent.data?.find(
    (challenge) =>
      challenge.kind === "daily" &&
      challenge.wordLength === length &&
      challengeDay(challenge.day)?.toISOString().slice(0, 10) ===
        now.toISOString().slice(0, 10),
  );
  const dailyAction = today?.finished
    ? "View today's results"
    : today?.guesses.length
      ? "Continue today's puzzle"
      : "Play today's puzzle";
  const start = async (method: string) => {
    if (pending.current) return;
    pending.current = true;
    setStarting(method);
    try {
      const challenge = await localCall<Challenge>(method, [length]);
      await navigate({
        to: "/challenge/$token",
        params: { token: challenge.id },
      });
    } catch (error) {
      toast.error(
        userErrorMessage(
          error,
          "Could not start this challenge. Please try again.",
        ),
      );
    } finally {
      pending.current = false;
      setStarting(null);
    }
  };
  return (
    <main
      className="mx-auto w-full max-w-2xl space-y-6 px-4 py-5"
      data-ocid="challenges.page"
    >
      <AppButton
        className={button}
        onClick={() => void navigate({ to: "/lobby" })}
      >
        <ArrowLeft size={16} />
        Lobby
      </AppButton>
      <h1 className="text-2xl font-bold">Daily &amp; Friend Challenges</h1>
      <>
        <fieldset disabled={busy} className="space-y-3">
          <legend className="text-sm font-semibold">
            Word length for either challenge
          </legend>
          <div className="grid grid-cols-3 gap-2">
            {[5, 6, 7].map((value) => (
              <label
                key={value}
                className={`flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-md border border-border px-1 py-2 text-sm font-semibold ${length === value ? "border-primary bg-primary/10 text-primary" : ""}`}
              >
                <input
                  type="radio"
                  className="h-4 w-4 shrink-0 accent-primary"
                  name="challenge-word-length"
                  value={value}
                  checked={length === value}
                  disabled={busy}
                  onChange={() => setLength(value)}
                />
                {value} letters
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <AppButton
              className="flex min-h-14 w-full items-center gap-3 rounded-md border border-border px-4 py-4 text-left font-semibold hover:bg-muted/40"
              disabled={busy}
              data-ocid="challenges.daily_button"
              onClick={() => void start("dailyChallenge")}
            >
              <CalendarDays size={20} className="shrink-0" />
              {starting === "dailyChallenge"
                ? "Opening puzzle..."
                : dailyAction}
            </AppButton>
            <p className="text-sm text-muted-foreground">
              Solo puzzle. Same daily word for everyone.
            </p>
          </div>
          <div className="space-y-2">
            <AppButton
              className="flex min-h-14 w-full items-center gap-3 rounded-md border border-border px-4 py-4 text-left font-semibold hover:bg-muted/40"
              disabled={busy}
              data-ocid="challenges.friend_button"
              onClick={() => void start("createReplay")}
            >
              <Send size={20} className="shrink-0" />
              {starting === "createReplay"
                ? "Creating challenge..."
                : "Create friend challenge"}
            </AppButton>
            <p className="text-sm text-muted-foreground">
              Play first, then share. Friends play on their own time.
            </p>
          </div>
        </div>
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>
            Next daily puzzle:{" "}
            <time
              dateTime={reset.toISOString()}
              data-ocid="challenges.reset_time"
            >
              {dailyResetLabel(reset, now)}
            </time>
          </p>
          <p>Friend challenge links stay open for 30 days.</p>
        </div>
        {recent.isPending && (
          <output className="block text-sm">Loading your puzzles...</output>
        )}
        {recent.isError && (
          <div className="space-y-2">
            <p role="alert" className="text-sm">
              {userErrorMessage(
                recent.error,
                "Could not load your recent puzzles.",
              )}
            </p>
            <AppButton className={button} onClick={() => void recent.refetch()}>
              Retry recent puzzles
            </AppButton>
          </div>
        )}
        {recent.isSuccess && !recent.data.length && (
          <p className="text-sm text-muted-foreground">
            No puzzles started yet.
          </p>
        )}
        {Boolean(recent.data?.length) && (
          <section className="space-y-2 border-t border-border pt-4">
            <h2 className="font-semibold">Your recent puzzles</h2>
            {recent.data?.map((challenge) => {
              const progress = challengeProgress(challenge, now);
              return (
                <AppButton
                  key={challenge.id}
                  className={`${button} w-full items-start justify-between gap-3 text-left text-sm hover:bg-muted/40`}
                  data-ocid="challenges.recent_item"
                  onClick={() =>
                    void navigate({
                      to: "/challenge/$token",
                      params: { token: challenge.id },
                    })
                  }
                >
                  <span className="min-w-0 space-y-1">
                    <span className="block font-semibold">
                      {challenge.kind === "daily"
                        ? "Daily puzzle"
                        : "Friend challenge"}{" "}
                      · {challenge.wordLength} letters
                    </span>
                    <span className="block text-xs font-normal text-muted-foreground">
                      {challengeDateLabel(challenge.day)}
                    </span>
                    <span className="block text-xs font-normal">
                      <span
                        className={`rounded-sm border px-1.5 py-0.5 ${progress.status === "Expired" ? "border-destructive/40 text-destructive" : progress.status === "Solved" ? "border-green-600/40 text-green-600" : progress.status === "In progress" ? "border-primary/40 text-primary" : "border-border text-muted-foreground"}`}
                      >
                        {progress.status}
                      </span>{" "}
                      · {progress.guesses}
                      {progress.status === "Expired" && (
                        <span className="mt-1 block text-muted-foreground">
                          Daily deadline passed
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs">
                    {progress.action}
                    <ArrowRight size={14} aria-hidden="true" />
                  </span>
                </AppButton>
              );
            })}
          </section>
        )}
      </>
    </main>
  );
}

export function ChallengeRound() {
  const { sessionToken } = useAuth();
  const { token } = useParams({ strict: false }) as { token: string };
  const navigate = useNavigate();
  const client = useQueryClient();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requestVersion = useRef(0);
  const inFlight = useRef(false);
  const queryKey = ["local-challenge", sessionToken, token];
  const query = useQuery({
    queryKey,
    queryFn: () => localCall<Challenge>("challengeState", [token]),
    retry: false,
    refetchInterval: (query) => (query.state.data?.finished ? 3000 : false),
  });
  const state = query.data;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const expired = Boolean(state && isDailyExpired(state, now));
  // biome-ignore lint/correctness/useExhaustiveDependencies: A different challenge must clear the previous input and error.
  useEffect(() => {
    setInput("");
    setError("");
    setBusy(false);
    inFlight.current = false;
    requestVersion.current += 1;
    return () => {
      requestVersion.current += 1;
    };
  }, [token, sessionToken]);
  useEffect(() => {
    const last = state?.guesses.at(-1)?.word;
    if (last)
      setInput((value) =>
        value.toLowerCase() === last.toLowerCase() ? "" : value,
      );
  }, [state?.guesses]);
  const onKey = (key: string) => {
    if (
      !state ||
      state.finished ||
      isDailyExpired(state) ||
      busy ||
      inFlight.current
    )
      return;
    if (key === "BACKSPACE") {
      setInput((value) => value.slice(0, -1));
      setError("");
    } else if (key === "ENTER") {
      if (input.length !== state.wordLength) {
        setError(`Enter ${state.wordLength} letters.`);
        return;
      }
      setBusy(true);
      inFlight.current = true;
      const version = requestVersion.current;
      setError("");
      void localCall<Challenge>("submitChallengeGuess", [token, input])
        .then((next) => {
          if (version !== requestVersion.current) return;
          client.setQueryData(queryKey, next);
          setInput("");
        })
        .catch((reason) => {
          if (version !== requestVersion.current) return;
          setError(
            userErrorMessage(
              reason,
              "Could not confirm that guess. Check your connection and try again.",
            ),
          );
          void client.invalidateQueries({ queryKey });
        })
        .finally(() => {
          if (version !== requestVersion.current) return;
          inFlight.current = false;
          setBusy(false);
        });
    } else if (/^[A-Z]$/.test(key)) {
      setInput((value) =>
        value.length < state.wordLength ? value + key : value,
      );
      setError("");
    }
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(
        `${localInviteOrigin()}/challenge/${token}`,
      );
      toast.success("Challenge link copied");
    } catch {
      toast.error("Could not copy. Select the link below to copy it.");
    }
  };
  if (query.isError)
    return (
      <main className="mx-auto max-w-xl space-y-4 p-6">
        <p role="alert">
          {userErrorMessage(
            query.error,
            "Could not load this challenge. Please try again.",
          )}
        </p>
        <AppButton
          className={button}
          onClick={() => void navigate({ to: "/challenges" })}
        >
          Back to challenges
        </AppButton>
      </main>
    );
  if (!state)
    return (
      <output className="block p-6 text-center">Loading challenge...</output>
    );
  const active = !state.finished && !expired;
  return (
    <div
      className={
        active
          ? "game-live challenge-live flex flex-col bg-background"
          : "mx-auto w-full max-w-2xl px-4 py-5"
      }
      style={{ "--word-length": state.wordLength } as React.CSSProperties}
      data-ocid="challenge.page"
    >
      <header className="game-header flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <AppButton
          aria-label="Back to challenges"
          className="min-h-11 px-2 text-sm"
          onClick={() => void navigate({ to: "/challenges" })}
        >
          <ArrowLeft size={16} />
        </AppButton>
        <h1 className="min-w-0 flex-1 text-center text-xs font-semibold sm:text-sm">
          {state.kind === "daily" ? "Daily puzzle" : "Friend challenge"} ·{" "}
          {state.wordLength} letters
        </h1>
        <span className="text-xs text-muted-foreground">
          {state.guesses.length} of 6 guesses
        </span>
        <GamePreferences />
      </header>
      {expired ? (
        <main className="space-y-4 py-5" data-ocid="challenge.expired">
          <h2 className="text-xl font-bold">Daily puzzle expired</h2>
          <p className="text-sm text-muted-foreground">
            {challengeDateLabel(state.day)} · The next daily puzzle has opened.
            This unfinished puzzle is closed.
          </p>
          <TileGrid
            wordLength={state.wordLength}
            guesses={state.guesses}
            currentInput=""
            maxGuesses={6}
          />
          <AppButton
            className={button}
            onClick={() => void navigate({ to: "/challenges" })}
          >
            Back to daily puzzles
          </AppButton>
        </main>
      ) : active ? (
        <main className="game-main flex min-h-0 flex-1 flex-col items-center gap-2 px-3 py-3">
          <p className="challenge-meta shrink-0 text-xs text-muted-foreground">
            {state.kind === "daily"
              ? `${challengeDateLabel(state.day)} · ${state.streak}-day streak`
              : "Your puzzle · Friends play separately"}
          </p>
          <div className="coop-board">
            <TileGrid
              wordLength={state.wordLength}
              guesses={state.guesses}
              currentInput={input}
              maxGuesses={6}
            />
          </div>
          <output
            className="challenge-status flex h-10 w-full shrink-0 items-center justify-center overflow-hidden px-2 text-center text-sm text-destructive"
            aria-live="polite"
            data-ocid="challenge.status"
          >
            <span
              className={`line-clamp-2 break-words ${!error ? "text-muted-foreground" : ""}`}
            >
              {error || (busy ? "Checking guess..." : "")}
            </span>
          </output>
          <Keyboard guesses={state.guesses} onKey={onKey} disabled={busy} />
        </main>
      ) : (
        <main className="space-y-5 py-5">
          <h2 className="text-2xl font-bold">
            {state.solved
              ? `Solved in ${state.guesses.length} ${state.guesses.length === 1 ? "guess" : "guesses"}`
              : "The word was"}{" "}
            <span className="uppercase text-primary">{state.answer}</span>
          </h2>
          {state.kind === "daily" && (
            <p className="text-sm">
              {challengeDateLabel(state.day)} · {state.streak}-day streak
            </p>
          )}
          <section aria-label="Your completed puzzle" className="space-y-3">
            <h3 className="text-sm font-semibold">Your puzzle</h3>
            <TileGrid
              wordLength={state.wordLength}
              guesses={state.guesses}
              currentInput=""
              maxGuesses={6}
            />
          </section>
          <LearningRecap
            word={state.answer ?? ""}
            won={state.solved}
            guessCount={state.guesses.length}
            mode={GameMode.versus}
          />
          <div className="space-y-2 border-y border-border py-4">
            <AppButton
              className={`${button} bg-primary text-primary-foreground`}
              onClick={() => void share()}
            >
              <Copy size={16} />
              Copy friend invite
            </AppButton>
            <div className="flex items-center gap-2">
              <Link size={16} />
              <input
                aria-label="Challenge link"
                readOnly
                value={`${localInviteOrigin()}/challenge/${token}`}
                onFocus={(event) => event.target.select()}
                className="min-h-11 min-w-0 flex-1 rounded border border-border bg-background px-3 text-sm"
              />
            </div>
          </div>
          <section aria-label="Challenge results">
            <h3 className="font-semibold">Same word, your own pace</h3>
            <table className="mt-2 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="py-2">Player</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {state.scores.map((score, i) => (
                  <tr
                    key={`${score.username}-${i}`}
                    className="border-b border-border"
                  >
                    <td className="py-3">
                      {score.isYou ? "You" : score.username}
                    </td>
                    <td>
                      {score.solved
                        ? `Solved in ${score.guesses} ${score.guesses === 1 ? "guess" : "guesses"}`
                        : "Not solved"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <AppButton
            className={button}
            onClick={() => void navigate({ to: "/challenges" })}
          >
            Back to challenges
          </AppButton>
        </main>
      )}
    </div>
  );
}
