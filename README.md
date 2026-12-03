# Masifa Community Grammar School Alumni

A separate React + Vite + Supabase alumni community starter. It uses a premium green-and-gold theme and contains no school photographs.

## Included
- Open member registration and login
- Member profiles with graduation year
- Alumni directory
- Community feed and posting
- Like button
- Events placeholder

## Connect the backend
1. Create a **new Supabase project** for Masifa Alumni. Keep the Gifted Mind Cyber Cafe project separate.
2. In the new project's SQL Editor, run `supabase/schema.sql`.
3. Copy `.env.example` to `.env`.
4. Put the new project's Project URL in `VITE_SUPABASE_URL`.
5. Put its publishable key (or legacy anon key) in `VITE_SUPABASE_ANON_KEY`.
6. Install and run:
   - `npm install`
   - `npm run dev`
7. For Netlify, add the same two environment variables in Site configuration → Environment variables, then deploy.

Never put a Supabase secret/service-role key in frontend code or a VITE_ variable.

## Email confirmation
Supabase Auth email confirmation settings control whether a new member must verify their email before the first login. To allow immediate access, turn off email confirmations in the new project's Authentication settings. Consider spam and fake accounts before doing so.

## Current scope
Private direct messages, comments, event publishing and admin roles are not wired up in this first starter yet; the interface/data foundation can be expanded next.
