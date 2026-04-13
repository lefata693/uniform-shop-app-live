# Uniform Shop App

A Next.js + Supabase inventory app for the school uniform shop.

## Features
- Email/password login with Supabase Auth
- Stock in
- Basket-style stock out
- Cash vs issued-to-school
- Transfer destination field
- Current stock view from SQL view
- Transaction history

## Environment variables
Create `.env.local` with:

```bash
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_or_anon_key
```

## Run locally
```bash
npm install
npm run dev
```

## Deploy to Vercel
- Push this folder to GitHub
- Import the repo into Vercel
- Add the same environment variables in Vercel
- Deploy
