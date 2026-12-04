import { Toaster } from "@/components/ui/sonner";
import { InternetIdentityProvider } from "@caffeineai/core-infrastructure";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CrossGameAlert } from "./components/CrossGameAlert";
import { LoadingSpinner } from "./components/LoadingSpinner";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { APP_RELEASE } from "./lib/release";
import { userErrorMessage } from "./lib/requestError";
import Admin from "./pages/Admin";
import { ChallengeRound, Challenges } from "./pages/Challenges";
import Game from "./pages/Game";
import JoinByToken from "./pages/JoinByToken";
import Lobby from "./pages/Lobby";
import Login, { LoginModal } from "./pages/Login";
import Practice from "./pages/Practice";
import Stats from "./pages/Stats";
import WordBank from "./pages/WordBank";

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 1000 } },
});

// ─── Loading splash ─────────────────────────────────────────────────────────
const TILES = ["W", "O", "R", "D", "U", "E", "L"];

function LoadingScreen({ onDone }: { onDone: () => void }) {
  const [flipped, setFlipped] = useState<boolean[]>(TILES.map(() => false));
  const [done, setDone] = useState(false);

  useEffect(() => {
    TILES.forEach((_, i) => {
      setTimeout(() => {
        setFlipped((prev) => {
          const next = [...prev];
          next[i] = true;
          return next;
        });
      }, i * 180);
    });
    const totalDelay = TILES.length * 180 + 600;
    const timer = setTimeout(() => {
      setDone(true);
      setTimeout(onDone, 400);
    }, totalDelay);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <div
      className={`safe-overlay fixed inset-0 z-50 flex flex-col items-center justify-center bg-background transition-opacity duration-400 ${
        done ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      aria-label="Loading Worduel"
      aria-busy="true"
    >
      <div className="flex flex-col items-center gap-8">
        <div className="flex gap-1 sm:gap-2">
          {TILES.map((letter, i) => (
            <div
              key={letter}
              className={`w-9 h-9 sm:w-14 sm:h-14 flex items-center justify-center rounded-md border-2 font-display font-black text-xl sm:text-2xl select-none transition-all duration-300 ${
                flipped[i]
                  ? i % 3 === 0
                    ? "tile-correct border-[oklch(0.55_0.18_142)] bg-[oklch(0.55_0.18_142)]"
                    : i % 3 === 1
                      ? "tile-present border-[oklch(0.65_0.15_66)] bg-[oklch(0.65_0.15_66)]"
                      : "bg-muted border-muted-foreground/30 text-foreground"
                  : "bg-card border-border/60 text-foreground"
              }`}
              style={{
                transform: flipped[i] ? "rotateX(0deg)" : "rotateX(90deg)",
                transitionDelay: `${i * 0.05}s`,
              }}
            >
              {letter}
            </div>
          ))}
        </div>
        <div className="text-center space-y-2">
          <p className="font-body text-muted-foreground text-sm animate-pulse">
            Multiplayer Word Game
          </p>
        </div>
        <LoadingSpinner size="sm" />
      </div>
    </div>
  );
}

function AuthModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="safe-overlay fixed inset-0 z-40 overflow-y-auto bg-background/95 px-4 py-8 backdrop-blur-sm"
      data-ocid="auth_modal.dialog"
      aria-modal="true"
      aria-label="Sign in or create account"
    >
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-4">
        <LoginModal onClose={onClose} />
        <div className="rounded-xl border border-primary/50 bg-primary/10 p-4">
          <p className="font-display text-base font-black text-foreground">
            Try without an account
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Practice words as a guest. Anything you save stays on this device
            until you sign in.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              window.location.assign("/practice");
            }}
            className="mt-3 flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 py-3 text-sm font-display font-bold text-primary-foreground hover:bg-primary/90"
            data-ocid="auth_modal.guest_practice_button"
          >
            Start Guest Practice
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── RootLayout ────────────────────────────────────────────────────────────
//
// ARCHITECTURE CONTRACT — READ BEFORE MODIFYING:
//
// RootLayout is the component for the root TanStack Router route.
// It renders INSIDE <RouterProvider>, meaning:
//   - All TanStack Router hooks (useRouterState, useNavigate, etc.) are SAFE here.
//   - CrossGameAlert (which calls useRouterState) MUST live here, never above.
//
// InternetIdentityProvider and AuthProvider are mounted HERE (inside router)
// so they can never call router hooks before RouterProvider is ready.
// This is the permanent fix for the "Cannot read properties of null (__store)" crash.
//
// DO NOT move InternetIdentityProvider or AuthProvider above RouterProvider.
// DO NOT move CrossGameAlert above RouterProvider.
//
function RootLayout() {
  return (
    <InternetIdentityProvider withAttributes={false}>
      <AuthProvider>
        <RootApp />
      </AuthProvider>
    </InternetIdentityProvider>
  );
}

function RootApp() {
  const { user, isConnecting } = useAuth();
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  });
  const [loadingDone, setLoadingDone] = useState(false);
  const [modalDismissed, setModalDismissed] = useState(false);
  const allowGuestRoute =
    pathname === "/practice" ||
    pathname === "/word-bank" ||
    pathname === "/login";
  const showModal = loadingDone && !user && !modalDismissed && !allowGuestRoute;

  if (isConnecting)
    return (
      <main className="app-shell flex items-center justify-center px-6 text-center">
        <output>Keeping your words and stats...</output>
      </main>
    );

  return (
    <div
      className="app-shell flex flex-col bg-background"
      data-ocid="app.shell"
      data-worduel-release={APP_RELEASE}
    >
      {/* Loading splash overlay — pure visual, never blocks RouterProvider */}
      {!loadingDone && <LoadingScreen onDone={() => setLoadingDone(true)} />}

      {/* Auth modal for unauthenticated users after splash */}
      {showModal && <AuthModal onClose={() => setModalDismissed(true)} />}

      {/*
       * CrossGameAlert calls useRouterState() internally.
       * It is SAFE here because RootApp is inside RouterProvider.
       * NEVER move this above <RouterProvider>.
       */}
      {user && (
        <div className="app-alert fixed left-1/2 -translate-x-1/2 z-50 px-4 w-full">
          <CrossGameAlert />
        </div>
      )}

      {/* Toaster: always mounted, inside router context */}
      <Toaster
        position="top-center"
        offset={16}
        mobileOffset={16}
        toastOptions={{ className: "font-body text-sm" }}
      />

      {/* Page outlet */}
      <Outlet />
    </div>
  );
}

// ─── Routes ──────────────────────────────────────────────────────────────────
const rootRoute = createRootRoute({ component: RootLayout });

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({ to: "/lobby" });
  },
});
const lobbyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/lobby",
  component: Lobby,
});
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/login",
  component: Login,
});
const gameRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/game/$gameId",
  component: function GameRoute() {
    const path = useRouterState({ select: (state) => state.location.pathname });
    return <Game key={path} />;
  },
});
const practiceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/practice",
  component: Practice,
});
const adminRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/admin",
  component: Admin,
});
const statsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/stats",
  component: Stats,
});
const wordBankRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/word-bank",
  component: WordBank,
});
const challengesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/challenges",
  component: Challenges,
});
const challengeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/challenge/$token",
  component: ChallengeRound,
});
const joinByTokenRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/game/join/$joinToken",
  component: JoinByToken,
});

const router = createRouter({
  routeTree: rootRoute.addChildren([
    indexRoute,
    lobbyRoute,
    loginRoute,
    joinByTokenRoute,
    gameRoute,
    practiceRoute,
    adminRoute,
    statsRoute,
    wordBankRoute,
    challengesRoute,
    challengeRoute,
  ]),
  defaultErrorComponent: ({ error }) => (
    <div
      className="app-shell flex flex-col items-center justify-center gap-4 bg-background px-6 text-center"
      data-ocid="app.route_error"
    >
      <div className="text-4xl">⚠️</div>
      <p className="font-display font-bold text-foreground text-xl">
        Something went wrong
      </p>
      <p className="text-muted-foreground font-body text-sm max-w-xs">
        {userErrorMessage(error, "Please refresh Worduel to try again.")}
      </p>
      <button
        type="button"
        className="btn-primary"
        onClick={() => window.location.reload()}
      >
        Refresh
      </button>
    </div>
  ),
  defaultNotFoundComponent: () => (
    <main
      className="app-shell flex flex-col items-center justify-center gap-4 bg-background p-6 text-center"
      data-ocid="app.not_found"
    >
      <h1 className="text-xl font-bold">Page not found</h1>
      <button
        type="button"
        className="btn-primary"
        onClick={() => window.location.assign("/lobby")}
      >
        Back to Lobby
      </button>
    </main>
  ),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// ─── App entry point ─────────────────────────────────────────────────────────
//
// Final provider hierarchy (outermost → innermost):
//   QueryClientProvider        — React Query cache (no router deps)
//     RouterProvider           — TanStack router context mounts FIRST
//       RootLayout             — root route component (inside router ✓)
//         InternetIdentityProvider  — ICP identity (inside router ✓)
//           AuthProvider            — session/user state (inside router ✓)
//             CrossGameAlert        — useRouterState() safe here ✓
//             Toaster               — inside router ✓
//             Outlet                — page components ✓
//
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
