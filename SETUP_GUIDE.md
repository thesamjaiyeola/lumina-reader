# Lumina Reader — Plain-Language Setup & Deployment Guide

Your ebook reader PWA is ready! To make it live on your phone and keep your books, highlights, and notes synced across devices, you only need to connect **3 free accounts** (takes about 10 minutes total):

---

## Step 1: Set Up Supabase (Free — Stores Your Account, Highlights & Notes)

1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New Project**, name it `lumina-reader`, choose a database password, and click **Create new project**.
3. Once it finishes setting up (~1 minute):
   - Go to **SQL Editor** (left sidebar) → **New Query**.
   - Open `supabase/schema.sql` from this project, copy everything inside, paste it into the SQL Editor, and click **Run**.
4. Get your 2 Supabase keys:
   - Go to **Project Settings** (gear icon) → **API**.
   - Copy **Project URL** (`VITE_SUPABASE_URL`).
   - Copy **anon / public** key (`VITE_SUPABASE_ANON_KEY`).

*(Optional tip: Under **Authentication → Providers → Email**, you can turn OFF "Confirm email" if you want instant sign-up without waiting for a verification email.)*

---

## Step 2: Set Up Google Drive (15 GB Free — Stores Your PDF & EPUB Files)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and sign in with your Google account.
2. Click **Select a project → New Project**, name it `Lumina Reader`, and click **Create**.
3. Enable the Google Drive API:
   - In the search bar at the top, type **Google Drive API**, open it, and click **Enable**.
4. Configure the OAuth Consent Screen:
   - Go to **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Branding / Audience**).
   - Choose **External**, fill in App Name (`Lumina Reader`) and your email.
   - Under **Test users**, add your own Gmail address so you can sign in immediately without waiting for Google app review.
5. Create your Client ID:
   - Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Application type: **Web application**.
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:5173` (for testing on your computer)
     - `https://your-site-name.netlify.app` (your Netlify URL once deployed!)
   - Click **Create** and copy the **Client ID** (`VITE_GOOGLE_CLIENT_ID`).

---

## Step 3: Push to GitHub & Deploy on Netlify (Free)

1. Push this project folder to a new repository on **GitHub**.
2. Go to [netlify.com](https://netlify.com) and sign in with GitHub.
3. Click **Add new site → Import an existing project → GitHub** and select your repo.
4. Netlify will auto-detect the build settings from `netlify.toml` (`npm run build`, publish folder `dist`).
5. Click **Add environment variables** and add these 3 variables:
   - `VITE_SUPABASE_URL` = *(your Supabase Project URL)*
   - `VITE_SUPABASE_ANON_KEY` = *(your Supabase anon key)*
   - `VITE_GOOGLE_CLIENT_ID` = *(your Google OAuth Client ID)*
6. Click **Deploy site**!
7. Once deployed, copy your new `https://....netlify.app` URL and add it to **Authorized JavaScript origins** in Google Cloud Console (Step 2.5 above).

---

## Step 4: Install on Your Phone Like a Real App (PWA)

- **On Android (Chrome):** Open your Netlify URL → tap the **3 dots** menu → **Install app** (or **Add to Home screen**).
- **On iPhone (Safari):** Open your Netlify URL → tap the **Share** button → **Add to Home Screen**.

You can now read PDFs and EPUBs, highlight passages, add your thoughts, export to `.docx` or clipboard, and switch phones anytime without losing a single highlight!
