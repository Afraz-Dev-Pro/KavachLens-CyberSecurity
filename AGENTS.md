# AGENTS.md — KavachLens Engineering & Collaboration Rules

KavachLens is an offline-first, zero-latency Indian phishing and scam detector built with Vite, React, TypeScript, Tailwind CSS, and React Three Fiber, deployed as a static SPA on Cloudflare Workers Static Assets (`kavachlens.cybersecuritytool.workers.dev`).

## Core Golden Rules

1. **Everyone imports shared interfaces from `src/types.ts`.**
2. **Never edit another member's files.** Respect the strict file ownership boundaries below so parallel work produces zero merge conflicts.
3. **Always run `npm run build` before committing** (along with `npx tsc --noEmit` and `npm test`).
4. **100% Offline-First Privacy Guarantee:** Never add `fetch()`, `XMLHttpRequest`, `WebSocket`, analytics, external fonts, CDN scripts, or remote HDRI/texture assets. `index.html` enforces `connect-src 'none';` via Content-Security-Policy.

---

## Strict 3-Member File Ownership Boundaries

### Member 1 — Tech Lead (Engine, Architecture, 3D Visualizer, Integration)
- `src/types.ts` (Single source of truth for all shared TypeScript interfaces)
- `src/engine/*` (Deterministic scam analyzer, URL anatomy parser, Unicode/homoglyph detector, privacy guard, tests)
- `src/components/ThreatScene.tsx` (Tab 2: 3D Attack-Path Visualizer powered by React Three Fiber)
- `src/App.tsx` (Main shell, navigation tabs, state orchestration)
- `AGENTS.md`
- Root configs (`package.json`, `tsconfig.json`, `vite.config.ts`, `wrangler.jsonc`, `index.html`, `public/_redirects`, `.gitignore`)

### Member 2 — Detection Rules, Dataset & Evaluation Lab
- `src/data/rules.ts` (Indian scam rule catalog implementing `ScamRule[]`)
- `src/data/dataset.json` (Labeled evaluation dataset matching `DatasetSample[]`)
- `src/data/failureCases.ts` (Documented edge/failure cases matching `FailureCase[]`)
- `src/components/RulesEvalLab.tsx` (Tab 3: Rules Inspector, Confusion Matrix, Precision/Recall/F1, Latency & Failure Case Explorer)

### Member 3 — Scanner Workbench & India Action Kit
- `src/components/ScannerLab.tsx` (Tab 1: Live Scam Scanner, inline highlight spans, URL anatomy breakdown, Unicode anomalies, "Why Safe?" signals)
- `src/components/IndiaActionKit.tsx` (Tab 4: Interactive response playbook & multilingual alert generator)
- `src/data/safetyResources.ts` (Verified Indian cybercrime helplines, UPI freeze steps, and reporting portals matching `SafetyResource[]`)

> If you need a new shared field or helper interface, coordinate with Member 1 to extend `src/types.ts` rather than redefining duplicate types inside member-owned files.

---

## Git Branch & PR Workflow

- **Member 1 (Lead):** Initializes `main`, locks `src/types.ts` and stubs, builds the core engine + 3D visualizer, and merges teammate PRs in Phase 4.
- **Member 2:** Works on branch **`member2-eval-lab`**, commits only to Member 2-owned files, pushes to `origin member2-eval-lab`, and opens a PR into `main`. Member 1 merges via Phase 4.
- **Member 3:** Works on branch **`member3-scanner-kit`**, commits only to Member 3-owned files, pushes to `origin member3-scanner-kit`, and opens a PR into `main`. Member 1 merges via Phase 4.

### Pre-Commit Verification Gate

Before every commit or PR push, run:

```bash
npx tsc --noEmit
npm run build
npm test
```

Use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`) and ensure `git status` is clean before opening a PR.
