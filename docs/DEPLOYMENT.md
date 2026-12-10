# BacktestLab — Deployment Guide

## Local-First Architecture
BacktestLab requires **zero external API keys, databases, or authentication** for its core quantitative workstation features. All sample datasets, CSV/JSON parsing, simulation, Monte Carlo, optimization, and exports run locally/client-side or via Next.js routes with zero-key fallbacks.

## Environment Variables
See `.env.example` for optional configuration:
- Market data provider API keys (optional; only needed if configuring an authenticated external provider in Phase 7).
- Supabase URL / anon key (optional; only for future cloud sync).

## Vercel Deployment
1. Push repository to GitHub.
2. Import project in Vercel (Next.js App Router auto-detected).
3. Run `npm run typecheck && npm run lint && npm run test && npm run build` prior to promotion.
4. Set any optional environment variables in Vercel Project Settings if external providers are enabled.
