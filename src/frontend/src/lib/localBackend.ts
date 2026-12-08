import { Actor, HttpAgent, type Identity } from "@icp-sdk/core/agent";
import type { IDL } from "@icp-sdk/core/candid";
import type { CreateGameResult, GameMode, backendInterface } from "../backend";
import { SESSION_KEY } from "../types";
import { LONGER_GUESSES } from "./longerWords";
import { PRACTICE_GUESSES } from "./practiceDictionary";
import { readWithDeadline } from "./readDeadline";
import { requestError } from "./requestError";

const IDENTITY = "__worduel_native_guest__";
export interface LocalGuest {
  token: string;
  username: string;
  isGuest?: boolean;
  guestProgress?: string;
}
export function localGuest(): LocalGuest | null {
  try {
    return JSON.parse(localStorage.getItem(IDENTITY) ?? "null");
  } catch {
    return null;
  }
}
interface NativeService {
  validateGuessWord: (word: string) => Promise<boolean>;
  getWordBank: (
    token: string,
  ) => Promise<{ revision: bigint; payload: string }>;
  putWordBank: (
    token: string,
    revision: bigint,
    payload: string,
  ) => Promise<{ revision: bigint; payload: string }>;
  appCall: (token: string, method: string, args: string) => Promise<string>;
  loginWithIdentity: (
    name: string,
  ) => Promise<{ ok: string } | { err: string }>;
  signInAndCarryGuest: (
    name: string,
    guestToken: string,
    words: string,
  ) => Promise<
    | { ok: { token: string; username: string; guestProgress: string } }
    | { err: string }
  >;
}
const idlFactory: IDL.InterfaceFactory = ({ IDL }) =>
  IDL.Service({
    validateGuessWord: IDL.Func([IDL.Text], [IDL.Bool], ["query"]),
    getWordBank: IDL.Func(
      [IDL.Text],
      [IDL.Record({ revision: IDL.Nat, payload: IDL.Text })],
      ["query"],
    ),
    putWordBank: IDL.Func(
      [IDL.Text, IDL.Nat, IDL.Text],
      [IDL.Record({ revision: IDL.Nat, payload: IDL.Text })],
      [],
    ),
    signInAndCarryGuest: IDL.Func(
      [IDL.Text, IDL.Text, IDL.Text],
      [
        IDL.Variant({
          ok: IDL.Record({
            token: IDL.Text,
            username: IDL.Text,
            guestProgress: IDL.Text,
          }),
          err: IDL.Text,
        }),
      ],
      [],
    ),
    appCall: IDL.Func([IDL.Text, IDL.Text, IDL.Text], [IDL.Text], []),
    loginWithIdentity: IDL.Func(
      [IDL.Text],
      [IDL.Variant({ ok: IDL.Text, err: IDL.Text })],
      [],
    ),
  });
let anonymousActor: Promise<NativeService> | undefined;
async function createNativeActor(identity?: Identity): Promise<NativeService> {
  const response = await fetch("/env.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Backend configuration is unavailable.");
  const config = await response.json();
  if (!config.backend_canister_id)
    throw new Error("The Caffeine backend canister is not configured.");
  const agent = await HttpAgent.create({
    host: config.backend_host || location.origin,
    identity,
  });
  if (import.meta.env.DEV && config.worduel_local === true)
    await agent.fetchRootKey();
  return Actor.createActor(idlFactory, {
    agent,
    canisterId: config.backend_canister_id,
  }) as unknown as NativeService;
}
function nativeActor() {
  if (!anonymousActor) {
    anonymousActor = createNativeActor().catch((error) => {
      anonymousActor = undefined;
      throw error;
    });
  }
  return anonymousActor;
}
const enumKinds = new Set([
  "correct",
  "present",
  "absent",
  "coop",
  "versus",
  "admin",
  "player",
  "opponentWon",
]);
const bigFields = new Set([
  "playerNum",
  "timestamp",
  "opponentGuessCount",
  "currentTurn",
  "createdAt",
  "endedAt",
  "myGuessCount",
  "totalWins",
  "totalLosses",
  "currentStreak",
  "bestStreak",
  "wins",
  "losses",
]);
function decode(value: unknown, key = ""): any {
  if (Array.isArray(value)) return value.map((item) => decode(item));
  if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 1 && entries[0][0] === "__worduelBigInt")
      return BigInt(String(entries[0][1]));
    if (entries.length === 1 && entries[0][0].startsWith("#")) {
      const kind = entries[0][0].slice(1);
      const payload = entries[0][1];
      if (enumKinds.has(kind) || key === "myOutcome") return kind;
      return {
        __kind__: kind,
        [kind]:
          kind === "won" && typeof payload === "number"
            ? BigInt(payload)
            : decode(payload, kind),
      };
    }
    return Object.fromEntries(
      entries.map(([field, item]) => [field, decode(item, field)]),
    );
  }
  if (typeof value === "number" && bigFields.has(key)) return BigInt(value);
  return value;
}
const timedReads = new Set([
  "getGameState",
  "getGameStateWithRole",
  "getMyActiveGames",
  "listPublicGames",
  "getMyProfile",
  "getUsernameForSession",
  "getRematchOffer",
]);
export async function localCall<T>(
  method: string,
  args: unknown[] = [],
  timeoutMs = 12000,
): Promise<T> {
  try {
    return await performLocalCall<T>(method, args, timeoutMs);
  } catch (error) {
    throw requestError(error);
  }
}

async function performLocalCall<T>(
  method: string,
  args: unknown[] = [],
  timeoutMs = 12000,
): Promise<T> {
  if (method === "connection") {
    if (!import.meta.env.DEV) return { origins: [location.origin] } as T;
    const response = await fetch("/__worduel_connection");
    return (await response.json()) as T;
  }
  const token = localGuest()?.token ?? localStorage.getItem(SESSION_KEY) ?? "";
  if (method === "submitGuess" || method === "submitChallengeGuess") {
    const word = String(
      args[method === "submitGuess" ? 2 : 1] ?? "",
    ).toLowerCase();
    if (!PRACTICE_GUESSES.has(word) && !LONGER_GUESSES.has(word)) {
      let accepted: boolean | undefined;
      try {
        accepted = await readWithDeadline(
          async () => (await nativeActor()).validateGuessWord(word),
          1500,
        );
      } catch {
        /* An unavailable query must not reject custom words. The update still validates. */
      }
      if (accepted === false) throw new Error("Not in the word list");
    }
  }
  if (method === "wordBankGet" || method === "wordBankPut") {
    const actor = await nativeActor();
    const bank =
      method === "wordBankGet"
        ? await readWithDeadline(() => actor.getWordBank(token), timeoutMs)
        : await actor.putWordBank(
            token,
            BigInt(Number(args[0])),
            String(args[1]),
          );
    return { revision: Number(bank.revision), payload: bank.payload } as T;
  }
  const request = async () =>
    (await nativeActor()).appCall(
      token,
      method,
      JSON.stringify(args, (_, value) =>
        typeof value === "bigint" ? Number(value) : value,
      ),
    );
  let result: string;
  try {
    // A read may be abandoned safely; mutations must not be retried implicitly.
    result = await (timedReads.has(method)
      ? readWithDeadline(request, timeoutMs)
      : request());
  } catch (error) {
    if (timedReads.has(method)) anonymousActor = undefined;
    throw error;
  }
  const decoded = decode(JSON.parse(result));
  if (method === "getWordCount" && typeof decoded === "number")
    return BigInt(decoded) as T;
  if (decoded?.day && /^\d+$/.test(decoded.day))
    decoded.day = new Date(Number(decoded.day) * 86400000)
      .toISOString()
      .slice(0, 10);
  return decoded as T;
}
let pendingGuest: Promise<LocalGuest> | null = null;
let shareOrigin: string | null = null;
export function localInviteOrigin(): string {
  return ["localhost", "127.0.0.1"].includes(location.hostname)
    ? shareOrigin || location.origin
    : location.origin;
}
export function storeNativeSession(guest: LocalGuest) {
  localStorage.setItem(IDENTITY, JSON.stringify(guest));
  localStorage.setItem(SESSION_KEY, guest.token);
}
export function connectLocalGuest(): Promise<LocalGuest> {
  if (!pendingGuest)
    pendingGuest = (async () => {
      const existing = localGuest();
      if (
        existing &&
        (await localCall<string | null>("getUsernameForSession")) ===
          existing.username &&
        (await localCall<boolean>("isGuestSession"))
      ) {
        const guest = { ...existing, isGuest: true };
        storeNativeSession(guest);
        return guest;
      }
      const guest = await localCall<LocalGuest>("guest");
      const session = { ...guest, isGuest: true };
      storeNativeSession(session);
      return session;
    })().finally(() => {
      pendingGuest = null;
    });
  return pendingGuest;
}
export async function signInNativeIdentity(
  identity: Identity,
  name: string,
  guestToken = "",
  words = "[]",
): Promise<LocalGuest> {
  try {
    const actor = await createNativeActor(identity);
    const result = await readWithDeadline(
      () => actor.signInAndCarryGuest(name, guestToken, words),
      30000,
    );
    if ("err" in result) throw new Error(result.err);
    const session = { ...result.ok, isGuest: false };
    return session;
  } catch (error) {
    throw requestError(error, "Could not finish sign-in. Please try again.");
  }
}
export const localBackend = new Proxy({} as backendInterface, {
  get: (_, method) =>
    typeof method === "string" && method !== "then"
      ? (...args: unknown[]) => localCall(method, args)
      : undefined,
});
export function createLocalMatch(
  token: string,
  mode: GameMode,
  isPrivate: boolean,
  length: number,
): Promise<CreateGameResult> {
  return localCall(isPrivate ? "createPrivateGame" : "createPublicGame", [
    token,
    mode,
    length,
  ]);
}
export function gameWordLength(game: unknown): number {
  const length = Number((game as { wordLength?: number } | null)?.wordLength);
  return length === 6 || length === 7 ? length : 5;
}
export async function friendOrigin(): Promise<string> {
  if (
    import.meta.env.DEV &&
    ["localhost", "127.0.0.1"].includes(location.hostname)
  ) {
    try {
      const reply = await localCall<{ origins: string[] }>("connection");
      shareOrigin =
        reply.origins.find((origin) => !origin.includes("172.")) ||
        reply.origins[0] ||
        location.origin;
    } catch {}
  }
  return localInviteOrigin();
}
