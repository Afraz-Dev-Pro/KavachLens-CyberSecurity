# AGENTS.md — KavachLens Engineering & Collaboration Rules

KavachLens is an offline-first, zero-latency Indian phishing and scam detector built with Vite, React, TypeScript, Tailwind CSS, and React Three Fiber, deployed as a static SPA on Cloudflare Pages.

## Core Golden Rules

1. **Everyone imports shared interfaces from `src/types.ts`.**
2. **Never edit another member's files.** Respect the strict file ownership boundaries below so parallel work produces zero merge conflicts.
3. **Always run `npm run build` before committing** (along with `npx tsc --noEmit` and `npm test`).
