import { useEffect, useRef, useState } from "react";
import {
  Link,
  Routes,
  Route,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useAuthio, SignedIn, SignedOut } from "@useauthio/react";
import { completeSignIn, startSignIn } from "./authio";

export function App() {
  return (
    <div style={{ maxWidth: 720, margin: "0 auto", padding: "2rem" }}>
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "2rem",
        }}
      >
        <h1 style={{ margin: 0 }}>%PROJECT_NAME%</h1>
        <nav style={{ display: "flex", gap: "1rem" }}>
          <Link to="/">Home</Link>
          <Link to="/dashboard">Dashboard</Link>
        </nav>
      </header>

      <SignedIn>
        <SignOutBar />
      </SignedIn>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sign-in" element={<SignIn />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </div>
  );
}

function Home() {
  return (
    <main>
      <SignedOut>
        <p>You are signed out. Try signing in below.</p>
        <SignIn />
      </SignedOut>
      <SignedIn>
        <p>You are signed in. Visit the <Link to="/dashboard">dashboard</Link>.</p>
      </SignedIn>
    </main>
  );
}

function SignIn() {
  const [params] = useSearchParams();
  return (
    <button type="button" onClick={() => startSignIn(params.get("next"))}>
      Sign in
    </button>
  );
}

function AuthCallback() {
  const { status, handleSignInResult } = useAuthio();
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Wait for the provider's first check so it can't overwrite this sign-in.
    // The code works once, so run once even in StrictMode.
    if (status === "loading" || started.current) return;
    started.current = true;
    completeSignIn()
      .then(async ({ session, next }) => {
        await handleSignInResult(session);
        navigate(next, { replace: true });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Sign-in failed");
      });
  }, [status, handleSignInResult, navigate]);

  if (!error) return <p>Completing sign-in…</p>;
  return (
    <main>
      <p role="alert" style={{ color: "crimson" }}>
        {error}
      </p>
      <SignIn />
    </main>
  );
}

function Dashboard() {
  const { user, status } = useAuthio();
  const navigate = useNavigate();

  useEffect(() => {
    if (status === "unauthenticated") {
      navigate("/sign-in?next=/dashboard", { replace: true });
    }
  }, [status, navigate]);

  if (status !== "authenticated") return <p>Loading...</p>;
  return (
    <main>
      <h2>Dashboard</h2>
      <p>Signed in as {user?.email}.</p>
      <pre
        style={{
          background: "#f4f4f5",
          padding: "1rem",
          borderRadius: 6,
          overflow: "auto",
        }}
      >
        {JSON.stringify(user, null, 2)}
      </pre>
    </main>
  );
}

function SignOutBar() {
  const { user, signOut } = useAuthio();
  return (
    <div
      style={{
        background: "#f4f4f5",
        padding: "0.75rem 1rem",
        borderRadius: 6,
        marginBottom: "1rem",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <span>Signed in as {user?.email}</span>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  );
}
