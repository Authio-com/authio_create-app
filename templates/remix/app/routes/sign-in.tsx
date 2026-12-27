import { useSearchParams } from "@remix-run/react";

export default function SignIn() {
  const [params] = useSearchParams();
  const next = params.get("next") ?? "/dashboard";
  return (
    <main style={{ maxWidth: 420, margin: "0 auto" }}>
      <h1>Sign in</h1>
      {params.has("failed") && (
        <p role="alert" style={{ color: "#b91c1c" }}>
          That sign-in didn't finish. Please try again.
        </p>
      )}
      {/* A plain link, not <Link>: this leaves the app. */}
      <a href={`/auth/sign-in?next=${encodeURIComponent(next)}`}>
        Continue to sign in
      </a>
    </main>
  );
}
