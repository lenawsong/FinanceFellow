import { useState } from "react";
import { useAuth } from "../auth/AuthContext";

type Mode = "signIn" | "signUp";

export function AuthPage() {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<Mode>("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    const result =
      mode === "signIn"
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password);

    setSubmitting(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    if (mode === "signUp") {
      setInfo("Check your email to confirm your account, then sign in.");
    }
  };

  const handleGoogle = async () => {
    setError(null);
    const result = await signInWithGoogle();
    if (result.error) setError(result.error);
    // On success, Supabase redirects the browser to Google and back —
    // nothing else to do here.
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">FinanceFellow</h1>
        <p className="auth-subtitle">
          {mode === "signIn" ? "Sign in to your saved plans." : "Create an account to save your plans."}
        </p>

        <button type="button" className="auth-google-button" onClick={handleGoogle}>
          Continue with Google
        </button>

        <div className="auth-divider">
          <span>or</span>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label className="field">
            <span className="field-label">Email</span>
            <span className="field-input-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </span>
          </label>

          <label className="field">
            <span className="field-label">Password</span>
            <span className="field-input-row">
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === "signIn" ? "current-password" : "new-password"}
              />
            </span>
          </label>

          {error ? <p className="field-error">{error}</p> : null}
          {info ? <p className="auth-info">{info}</p> : null}

          <button type="submit" className="submit-button" disabled={submitting}>
            {submitting ? "..." : mode === "signIn" ? "Sign in" : "Sign up"}
          </button>
        </form>

        <button
          type="button"
          className="auth-switch-mode"
          onClick={() => {
            setMode(mode === "signIn" ? "signUp" : "signIn");
            setError(null);
            setInfo(null);
          }}
        >
          {mode === "signIn"
            ? "Don't have an account? Sign up"
            : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
