# Clearpath One Box — V1 (stateless)

The self-routing One Box. One input, no tool-picking. A serverless router decides what the user needs (translate, sort, decode, estimate, reflect, trivial) and delivers it.

This is the deploy-ready version. The critical fix from the build plan is already done: the Anthropic call runs server-side in `/api/onebox.js`, never in the browser. The API key lives as a Vercel environment variable and is never exposed to the client.

## Structure

```
clearpath-onebox/
  api/onebox.js      serverless function (holds the Anthropic call + key)
  src/App.jsx        the One Box UI (calls /api/onebox, not Anthropic)
  src/main.jsx       React entry
  index.html         Vite shell
  package.json       deps + scripts
  vite.config.js     Vite + React
  vercel.json        build config
  .env.example       template for the local-dev key
```

## Deploy (GitHub + Vercel, same as wcg-daily-driver)

### 1. Push to GitHub
Create a new repo (e.g. `clearpath-onebox`), then from this folder:
```
git init
git add .
git commit -m "One Box V1 - stateless, serverless API"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/clearpath-onebox.git
git push -u origin main
```

### 2. Import into Vercel
- Vercel dashboard, Add New, Project, import the repo.
- Framework preset: Vite (it should auto-detect). Build command `vite build`, output `dist`. The included `vercel.json` already sets this.

### 3. Add your API key (THE STEP ONLY YOU CAN DO)
In the Vercel project: Settings, Environment Variables, add:
- Name: `ANTHROPIC_API_KEY`
- Value: your real Anthropic key (starts with `sk-ant-`)
- Apply to Production, Preview, and Development.

Then Deploy. Without this variable the app loads but the box returns an error, by design (the key is never in the code).

### 4. Point a URL at it
Once live, add a custom domain or subdomain off clearpath-advise.com in Vercel, Settings, Domains. Then drop the link in the X bio, Ignition footer, and anywhere else from the build plan.

## Local dev (optional)
```
npm install
cp .env.example .env       # put your real key in .env (gitignored)
npm run dev
```
Note: the serverless function under `/api` runs on Vercel. For full local testing of the API route, use `vercel dev` instead of `npm run dev` (requires the Vercel CLI). `npm run dev` alone serves the UI but the `/api/onebox` call needs the Vercel runtime.

## Notes locked in from the build plan
- Model string is `claude-sonnet-4-6`. This is correct and current. Do NOT swap it to an older identifier if a reviewer flags it.
- V1 is stateless. Nothing is saved. The privacy line in the UI stays literally true. Memory is V2 and would require updating that copy the same day it ships.
- The distress floor and decode-as-lens behavior live in the system prompt in `src/App.jsx`. Keep them.
