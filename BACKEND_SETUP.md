# Backend setup (Supabase + auth)

This adds real persistence and login. Until you complete this, the app shows
a "Setup needed" screen instead of crashing.

## 1. Create a Supabase project

Go to [supabase.com](https://supabase.com), sign up (free tier is fine),
and create a new project. Save the database password it gives you somewhere
safe — you likely won't need it directly, but if you ever need direct
Postgres access you will.

## 2. Run the schema

In your project dashboard: **SQL Editor → New query**. Paste the entire
contents of `supabase/schema.sql` (included in this project) and run it.
This creates the `saved_plans` table, indexes, and Row Level Security
policies that keep each user's data private to them.

## 3. Get your API credentials

**Project Settings → API**. You need two values:
- **Project URL** (looks like `https://abcdefgh.supabase.co`)
- **anon public key** (a long string starting with `eyJ...`)

## 4. Set up your local environment

```bash
cp .env.example .env
```
Open `.env` and paste in the two values from step 3:
```
VITE_SUPABASE_URL=https://abcdefgh.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```
`.env` is gitignored — never commit real credentials.

## 5. Enable email/password login (on by default)

Supabase enables email/password auth automatically. By default it requires
email confirmation before a new account can sign in — you'll get a
confirmation email when you sign up. For faster local testing, you can
turn this off: **Authentication → Providers → Email → toggle off "Confirm
email"** (turn it back on before you ever put this in front of real users).

## 6. (Optional, can do later) Enable Google login

This requires a Google Cloud project, separate from Supabase:
1. Go to [Google Cloud Console](https://console.cloud.google.com) → create
   a project (or use an existing one) → **APIs & Services → Credentials**
2. Create an **OAuth client ID**, type **Web application**
3. Add an authorized redirect URI — Supabase tells you the exact one to use
   under **Authentication → Providers → Google** in your Supabase
   dashboard (it looks like
   `https://abcdefgh.supabase.co/auth/v1/callback`)
4. Copy the generated **Client ID** and **Client Secret** into that same
   Supabase Google provider screen, and toggle it on

Nothing in the app's code needs to change for this — the "Continue with
Google" button already calls the right Supabase method; it just won't work
until the provider is configured on Supabase's side.

## 7. Run it

```bash
npm install
npm run dev
```
You should see a sign-up/sign-in screen. Create an account, and you should
land in the app with an empty History tab, ready to save your first plan.

## 8. AI chat (optional)

This adds a "Chat with AI" tab where you pick one saved plan and ask
questions about it. The AI only sees that one plan's data — nothing else,
and it's instructed never to invent numbers or discuss anything outside it.

**Database:** run `supabase/schema_chat.sql` in the SQL editor (same place
as step 3) — it's additive and doesn't touch `saved_plans`.

**API key:** get an API key from [console.anthropic.com](https://console.anthropic.com)
(Anthropic's developer console, separate from your Supabase account). Then:
- **For local testing:** you need the [Netlify CLI](https://docs.netlify.com/cli/get-started/)
  (`npm install -g netlify-cli`), since Netlify Functions don't run under
  plain `npm run dev` — Vite doesn't know how to execute them. Instead run:
  ```bash
  netlify dev
  ```
  which serves the frontend *and* the function together on one port. The
  first time you run it, it'll ask you to log in / link the site. Set your
  key locally by creating a `.env` entry it can read, or use
  `netlify env:set ANTHROPIC_API_KEY sk-ant-...` — either way, never commit
  this key to git.
- **For production:** in your Netlify site dashboard → Site configuration →
  Environment variables → add `ANTHROPIC_API_KEY` with your real key. This
  is a server-side-only variable (no `VITE_` prefix), so it's never bundled
  into the frontend JS — the browser never sees it.

**What "no hallucinating" actually means here:** every number the AI can
reference (required contribution, take-home pay, suggested allocation,
etc.) was already computed by this app's own tested calculation engine
before the request is even sent — the AI's job is only to explain those
numbers in plain language, not calculate anything itself. It's also
instructed to refuse questions unrelated to the selected plan and to say
"I don't have that information" rather than guess when something isn't in
the data it was given.
## What to expect

- Saving a plan on Home or Investments now writes to Supabase instead of
  your browser's local storage
- The History tab loads from Supabase on login and shows both retirement
  plans and investment profiles
- Loading a saved plan from History and clicking "Update loaded plan"
  edits that same row in place, rather than creating a duplicate
- Signing out and back in (or opening the app on a different device, once
  deployed) shows the same saved data — that's the actual payoff of this
  step
- On the "Chat with AI" tab, selecting a plan and asking questions gets
  answers grounded only in that plan's precomputed numbers
