export function SetupNeededPage() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1 className="auth-title">Setup needed</h1>
        <p className="auth-subtitle">
          FinanceFellow needs a Supabase project to save your plans.
        </p>
        <ol className="setup-steps">
          <li>
            Create a free project at{" "}
            <a href="https://supabase.com" target="_blank" rel="noreferrer">
              supabase.com
            </a>
          </li>
          <li>Run the SQL in <code>supabase/schema.sql</code> in your project's SQL editor</li>
          <li>
            Copy <code>.env.example</code> to <code>.env</code> and fill in your project's URL
            and anon key (Project Settings → API)
          </li>
          <li>Restart the dev server</li>
        </ol>
      </div>
    </div>
  );
}
