# Vercel Deployment Steps

## Pre-deploy checklist

- [ ] Decide whether to commit `LOADING_STATE_AUDIT.md` / `OPTIMISTIC_RENDERING_AUDIT.md` or gitignore them
- [ ] Commit uncommitted changes (`BudgetCategoryForm.tsx`, `BudgetSection.tsx`, `UpdateFailedToast.tsx`)

## Steps

### 1. Commit and push your code

```bash
git add -A && git commit -m "ready for deploy" && git push
```

### 2. Import to Vercel

- Go to [vercel.com/new](https://vercel.com/new) and import `joeowenca/budge-it`, or run `npx vercel` in the repo and link it.
- Vercel auto-detects Next.js — no framework config needed.

### 3. Add environment variables in Vercel

Project → Settings → Environment Variables. Add these for **Production, Preview, and Development**:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | From `.env.local` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From `.env.local` |
| `DATABASE_URL` | Port **6543** pooler URL (correct for serverless) |
| `DATABASE_URL_UNPOOLED` | Port **5432** direct connection string (only if running migrations via Vercel) |

### 4. Run Drizzle migrations against the production DB

Migrations live in `drizzle/` but there's no script to apply them. Run once, locally, against the production database:

```bash
DATABASE_URL_UNPOOLED="postgresql://...port 5432..." npx drizzle-kit migrate
```

> DDL migrations need the direct (5432) connection — prepared statements break through the 6543 transaction pooler.

Recommended `package.json` scripts to add:

```json
"db:migrate": "drizzle-kit migrate",
"db:push": "drizzle-kit push",
"db:studio": "drizzle-kit studio"
```

### 5. Update Supabase auth config

Supabase dashboard → Authentication → URL Configuration:

- [ ] Set **Site URL** to `https://budge-it.joeowen.ca`
- [ ] Add `https://budge-it.joeowen.ca/**` to **Redirect URLs** as well
- [ ] Add `http://localhost:3000` to **Redirect URLs** too, so local dev signups redirect correctly (dev and prod share the same Supabase project and allow-list)

Otherwise login redirects break after authentication.

The sign-up flow passes `emailRedirectTo: <origin>/sign-in?verified=1` so the
confirmation email link lands back on the sign-in page, which then shows
"Account verified! Please sign in to continue". Supabase (GoTrue) only honours
that redirect when its origin matches the Site URL / Redirect URLs allow-list —
which is exactly what the two checkboxes above configure.

### 6. Verify production

- [ ] Hit the deployed URL and sign in
- [ ] Confirm a page that reads from the DB works

## After deployment

- Every `git push` to `main` auto-deploys to production
- PRs get preview deployments automatically
