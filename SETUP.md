# Gifted Mind Cyber Cafe Platform — Website Setup

This is a **website only**. Customers will visit a web link, create an account, and chat with you. You will use a private admin inbox on the same website to read and reply. There is no Android app or APK in this package.

## What the website includes
- Customer sign-up and login
- Private one-to-one chat between each customer and Gifted Mind
- Owner/admin inbox showing customers and their messages
- Owner replies from the dashboard
- Chat refreshes automatically every few seconds
- WhatsApp shortcut: +234 905 973 1754
- Mobile-friendly website layout

## Step 1 — Create your Supabase database
1. Open https://supabase.com/dashboard and open the project you created.
2. Open **SQL Editor**.
3. Open `supabase/schema.sql` from this folder, copy all its contents and run it in SQL Editor.
4. Open **Project Settings → API**. Copy the **Project URL** and **anon/public key**.

## Step 2 — Connect the website
1. Make a copy of `.env.example` and name it `.env`.
2. Put your Supabase Project URL after `VITE_SUPABASE_URL=`.
3. Put the anon/public key after `VITE_SUPABASE_ANON_KEY=`.
4. Save the file. Never put a service-role or secret key in `.env`.

## Step 3 — Make your owner account an admin
1. Start the website or publish it, then create an account using **roqeebayomideazeez476@gmail.com**.
2. Return to Supabase → SQL Editor and run:

```sql
update public.profiles
set role = 'admin'
where email = 'roqeebayomideazeez476@gmail.com';
```

3. Log out and log back in. You should now see the private customer inbox. Do not promote customer accounts to admin.

## Step 4 — Preview the website
You need a computer with Node.js LTS installed. Open a terminal in this project folder and run:

```bash
npm install
npm run dev
```

## Step 5 — Publish it online
1. Run `npm run build` to create the website files in the `dist` folder.
2. Upload the `dist` folder to a hosting service such as Netlify or Vercel.
3. Add these two environment variables in the hosting service settings, using the values from Supabase:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Redeploy the website.
5. In Supabase Authentication URL settings, add your published website address as the Site URL and allowed redirect URL.

The website is not live until these setup and publishing steps are completed.

## Safety and privacy
- Never ask customers to send passwords, OTPs, PINs or bank-card details in chat.
- Publish a privacy policy and terms before public launch.
- Test customer sign-up, customer-to-admin chat, admin replies and access restrictions before sharing the website.
