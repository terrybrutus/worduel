# WORDUEL Roadmap

## Gameplay Comfort And Daily Deadlines: December 8, 2026

UI release `2026.12.08.2` enlarges tile lettering, mobile key labels/heights and
the board's usable width without removing the safe viewport. A shared in-game
settings popover exposes light/dark mode and sound in daily, friend, multiplayer
and practice screens. Feedback uses familiar green/yellow/gray palettes, with
white light-mode backgrounds; branding accents remain separate. Theme/sound
preferences persist and synchronize immediately between mounted controls and the
keyboard, including the lobby's shared sound hook.

Delete repeats after a short hold, one character per 65ms, and stops on release,
pointer cancellation, capture loss, blur, hidden document, disable or unmount.
Single taps and keyboard/assistive activation remain single actions. Tile text
is no longer capped at 1.1rem. Small/landscape geometry remains constrained.

Unfamiliar guesses use the backend's existing read-only validateGuessWord query
before committing an update, avoiding consensus-update latency for rejected words.
The complete embedded guess sets skip unnecessary queries for known words. A
failed/timed-out query falls back to authoritative update validation rather than
rejecting custom words; no permissive fallback or AI-based word validity was added.
The challenge feedback band displays Checking guess while awaiting a reply.

Unfinished dailies close at the next UTC day on both client and server. History
shows an explicit Expired status and deadline explanation; old boards become
read-only, without revealing an unfinished answer. Completed results remain
viewable; friend challenges retain their 30-day policy. Dates use the requested
ordinal format, such as Dec. 8th, 2026, including correct 11th/12th/13th suffixes.

Verification includes Caffeine import preflight/stable compatibility, native
clock-advance deadline tests, ordinal/DST/error helper tests, mobile settings/
palette/persistence/repeat-delete tests, a deliberately delayed-update test for
fast invalid-word rejection, history/expired-screen UI fixtures, multiplayer
reconnect/rematch tests and giant-error/small-screen regressions. Local restore
hit a transient replica heap-rate limit; a bounded cooldown retry now preserves
and upgrades the saved snapshot instead of deleting it. No new services or
published credentials. Browser safe-area checks simulate insets, not a physical
iPhone/PWA installation.

## Clear Challenge Choices: December 8, 2026

UI release `2026.12.08.1` reserves selected styling for the 5/6/7-letter setting.
The daily and friend actions now have equal neutral resting styles and direct
verbs; one tap/click/Enter opens the requested flow. Keyboard focus is a separate
focus-visible outline, not a persistent mode highlight. The length selector is
explicitly shared by both actions and remains one equal-width row on small phones.
Daily puzzle replaces Daily Duel on these screens to avoid implying a live
opponent; friend challenges retain asynchronous sharing and comparison.

Recent puzzles show a date, explicit state, guesses used and Start/Continue/View
results actions. Today's daily button reflects existing progress. Both epoch-day
values from listChallenges and ISO dates from individual challenge responses are
handled without shifting a UTC puzzle date to the previous local calendar day.
The next daily reset is displayed in the player's local timezone, including DST,
with Today/Tomorrow rather than requiring a midnight-UTC conversion. Empty,
loading and recoverable history-error states are included.

Verification: Caffeine import preflight, focused date/progress/error tests and
native-backend browser checks. Touch tests at 390px/320px and desktop keyboard/
mouse checks cover direct activation, shared lengths, neutral actions, visible
keyboard focus, both real native creation flows and deterministic history-state
fixtures. New York and Tokyo browser timezones are covered. The screenshot's
oversized replica word-rejection payload is explicitly reproduced alongside
generic giant errors on phone, landscape and desktop; only a short safe message
appears in the fixed feedback band, separate from board and keyboard. Common
5/6/7-letter submissions, persistence, lost replies and duplicate Enter protection
also pass. No paid AI calls or new services; backend state/schema unchanged.
Safe-area measurements are simulated browser insets, not a physical iPhone test.

## Invitation Session Recovery: December 4, 2026

UI release `2026.12.04.2` includes the safe viewport below and repairs expired
session recovery on private invitations. Previously, Try again reused the same
rejected session. Reconnect and join now invokes the existing auth reconnect
flow while retaining the invitation URL. Session exceptions use the safe error
formatter instead of being misreported as generic connection failures. Guest
words remain in local storage and carry to the renewed guest as before; no
invitation bypass, new authentication service or backend state change was added.

`tools/fresh-invite-test.cjs` verifies the actual QR-dialog link in a brand-new
browser with no pre-created guest, separate player identity, joining, a submitted
guess, refresh, and idempotent reopening. A genuinely revoked local test session
reproduced the broken retry before this fix; reconnect now joins the intended
game and preserves saved words. Run against the real local native backend.
With WORDUEL_TEST_LIVE=1, only the non-destructive normal invitation scenario
runs; it passed on https://worduel-pqp.caffeine.xyz using two isolated test guests.
That URL currently serves an older frontend without the release marker or safe
viewport. This was a browser-opened QR destination, not a physical-camera scan,
and does not establish the cause of the earlier reported failure. Import the
latest main and confirm its footer release before further live testing.

## Global Safe Viewport: December 4, 2026

UI release `2026.12.04.1` replaces scrolling page padding with a fixed, clipped
safe-area frame. Every route, bootstrap/splash, error fallback, notification and
active match renders inside that frame. Dialogs, definition popovers and tooltips
use its overlay container and collision boundary. Ordinary pages scroll inside
the frame; device insets cannot scroll away. The standalone Apple status bar now
uses `black` rather than `black-translucent`. Insets remain device-reported, not
hardcoded iPhone dimensions, with dynamic viewport sizing and a legacy fallback.

Verified locally: native compilation/stable compatibility, freshly generated
bindings, TypeScript, lint and production build. `tools/safe-area-test.cjs` checks
all registered route entry points, unmatched/invalid links, clipped scrolling,
profile panels and live 5/6/7-letter versus matches at eight simulated sizes:
iPhone, OS-inset standalone, shortened keyboard viewport, small phone, Android,
tablet, landscape notch and desktop. `tools/safe-area-states.cjs` additionally
checks the splash, invitation QR dialog, submitted-word popover, practice results,
flashcards, quiz feedback/results, route errors and global crash fallback.
Daily/replay error recovery and input regression checks also pass. Dictionary/AI
responses are test fixtures; these browser checks incur no paid AI calls.

The browser checks use desktop Edge/Chromium with injected safe-area variables;
they are not physical iPhone Safari/PWA tests. Actual status-bar/keyboard behavior
and Google/Microsoft provider consent still require the imported HTTPS app. If an
existing home-screen installation retains old launch metadata, first sign in and
verify cloud progress before replacing that shortcut. Do not clear guest storage
as a cache workaround. Word packs remain deferred; no new service was added.

## Reliability First: December 3, 2026

The mobile Daily Duel report exposed a latest-code bug, not merely proof of an
outdated import: a rejected guess printed the entire replica error and squeezed
the board. Error messages now use a shared safe formatter and a fixed feedback
band. Daily/replay submissions guard against repeated Enter and reconcile lost
responses. Short landscape screens use board/keyboard columns, and keyboard
dimensions no longer animate. UI release `2026.12.03.1` is visible in the lobby.

Keep further feature expansion behind live release checks. Reproduce validation
errors, transport failures, lost responses, rotation, reloads, and account changes
on Daily/replay as well as ordinary multiplayer; successful builds and happy-path
tests alone did not cover these failures. The deployed Caffeine version and other
reported issues still require a live URL and real-device verification.

## Account Sign-In: November 21, 2026

Google and Microsoft sign-in now use Caffeine core-infrastructure 2.x, with a
passkey fallback under Other sign-in options. Guest play remains available.
The backend validates identity ownership and atomically transfers guest words,
review metadata, stats, history, active rooms, and daily/replay runs. Existing
accounts combine guest progress without counting the same transfer twice.
Word Bank syncing uses private typed endpoints with revision conflict detection.
No external auth service or email database was added; emails are not collected.

Native Wasm tests cover account isolation, retries, concurrent transfers, daily
progress, 1000-word banks, token expiry, and persistent upgrades. Browser tests
cover cancellation, transfer, reload, two-browser restoration/sync and sign-out
isolation, using a signed test identity with the external consent UI replaced.
Actual Google/Microsoft consent must still be checked on the imported live HTTPS
app. See `tools/ACCOUNT-SIGN-IN.md`. Word packs remain deferred.

## Earlier Guest Continuity Findings: November 21, 2026

The app now uses the native Caffeine backend (the older local-only snapshot
below predates that port). Returning visitors reuse a browser-stored guest
session token. Guest records have separate backend data, but tokens expire
after 30 days. Clearing storage, changing devices/browsers, or an isolated
home-screen installation can create a new guest identity. Ordinary refreshes
were tested to preserve the same guest. This is not permanent account recovery.

Login was on hold at that point. The account work above now prioritizes recovering and
merging guest Word Bank, stats, and history into a verified identity without
silently losing progress. Also plan guest-record retention/cleanup; anonymous
record creation must not be presented as durable cross-device account storage.

## Local Status: November 20, 2026

This snapshot describes the unpushed local preview, not a verified public release.
The historical "Progress Shipped" section below records earlier UI iterations;
an entry point or preset is not proof of a complete server-backed feature.

Working locally: login-free solo testing, live same-Wi-Fi versus/co-op with
5/6/7-letter boards, private invitations with QR codes, rematches, hidden opponent
letters, responsive match layout, submitted-word lookup, device-local Word Bank,
review scheduling, flashcards, mixed quizzes, selection counts, and sample words.

### Next To Finish

1. Private server-side AI is now configured. Live definition simplification and
   repeat-lookup caching passed. Live quiz drafts exposed ambiguity, so a separate
   reviewer now screens the choices; rejected drafts fall back rather than mark a
   reasonable answer wrong. Both generation and review share request limits and
   caching. More real generated-question quality testing remains necessary; an AI
   reviewer is still not a guarantee of semantic correctness.
2. Make real multiplayer reachable outside the local Wi-Fi. The current Node/Vite
   game service is for local testing; production backend parity, upgrades, durable
   hosting, and deployment tests remain release work, including longer-word play.
3. Add proper accounts/email verification, username editing, and cloud syncing
   for Word Bank/progress/stats. Login remains on hold. Current Word Bank data is
   browser-local, not an account-backed cloud collection.
4. Shared Daily Duel and asynchronous replay challenges now work locally for
   5/6/7 letters. They persist independent player boards, reveal comparison scores
   only after finishing, keep recent challenges, and support UTC daily streaks.
   Links last 30 days and still require this local server. Production hosting,
   account-linked history, and public leaderboards remain pending.
5. Add player-chosen valid dictionary words for opponents.
6. Add custom word packs, persistent private group/classroom rooms, host controls,
   leaderboards, and tournaments. Word packs and hosting remain deferred.
7. Validate a paid offering, then implement subscriptions, entitlements, and group
   reporting. Nothing here is a live paid service.
8. Complete physical-device/browser testing and public-release checks. Prepare an
   updated Mac local setup and LinkedIn portfolio walkthrough when requested.

### Optional Ideas Preserved, Not Required For The Next Release

- Friend challenges built from shared saved-word quizzes.
- A genuinely separate bluff-definition social mode; ordinary multiple choice
  is not that multiplayer mode.
- An optional teacher-style opponent, not the removed cosmetic computer pace.
- Cosmetics, themed packs, branded events, and richer host/group learning reports.
- Portfolio framing: a competitive word game with optional word discovery and
  review, rather than claiming a Wordle win alone demonstrates vocabulary mastery.

## Product Direction

WORDUEL should grow as a competitive and social word game, not as a cash-prize wagering product. Real-money head-to-head payouts would create strong cheating incentives because players can screenshot boards and use AI or solver apps. Paid value should come from hosting, personalization, education, custom content, and polished group experiences.

## First Six Priorities

1. Fix broken fundamentals: gameplay submission, validation, build scripts, deploy configuration, formatting, and basic auth/security hygiene.
2. Add async challenge links so one player can complete a board and send a replayable challenge to another player.
3. Add Daily Duel with shared daily puzzles, friend leaderboards, streaks, and recurring return reasons.
4. Improve end screens with definitions, share cards, rematch prompts, result comparisons, and clean "what happened" summaries.
5. Add custom rooms with room-specific word packs, friend/family/class groups, room leaderboards, and recurring challenges.
6. Test paid Pro Rooms or Tournament Host features after the game has repeat usage.

## Progress Shipped

- Fundamentals: restored backend dictionary validation, preserved frontend/backend checks, and reveal answers once the player has reached a finished outcome.
- Async challenge links: private invite links are now surfaced as a first-class "Send Challenge" entry point.
- Daily Duel: added a Daily Duel quick-start entry point for same-day challenge framing.
- End screens: added answer reveal fallback, word notes, and share-result copy.
- Custom rooms: added room presets for classic, daily, family, classroom, and tournament framing.
- Paid path: added Pro Rooms / Tournament Host preview cards for custom packs, leaderboards, and host controls without real-money winner payouts.

## Features To Preserve For Later

- Player-chosen words: each player picks a valid dictionary word for the opponent to guess.
- Custom word packs: couples, office, school vocabulary, sports, book clubs, faith/community, and private user-created packs.
- Definitions: show the answer definition after a game, especially for obscure words.
- Education mode: teachers or tutors can create vocabulary packs, classroom rooms, student leaderboards, and practice assignments.
- Tournament mode: bracket or league play, invite links, daily rounds, host controls, and room branding.
- Cosmetics: themes, tile animations, badges, victory effects, and profile flair without pay-to-win mechanics.
- Anti-cheat posture: avoid monetizing direct winner payouts unless there is a real anti-cheat system. Prefer trust-light mechanics such as paid hosting, paid packs, and paid analytics.

