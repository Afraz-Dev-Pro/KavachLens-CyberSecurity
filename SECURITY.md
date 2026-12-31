# KavachLens Security Assurance

**Assessment basis:** repository state after the release assurance changes, with evidence limited to the commands and tests listed below. This is a project assurance note, not a certification or an independent penetration test.

## Scope and non-goals

KavachLens is a local heuristic triage assistant. It is not antivirus software, does not authenticate senders or links, and cannot guarantee that a message, URL, or file is safe. A low score or absence of findings is not proof of legitimacy. File checks inspect selected local structure and metadata; they do not detonate or execute files.

The application bundle is delivered as static assets. During local triage, message text, extracted URLs, and file bytes are processed in browser memory. The deployment host still receives ordinary HTTP delivery requests and metadata, including the requester network address, requested asset paths, and timing. Browser extensions, endpoint software, and explicitly opened third-party sites are outside this application boundary.

## Threat model

In scope:

- Hostile SMS and URL text attempting XSS, pathological input processing, misleading Unicode, redirect tricks, or brand impersonation.
- Hostile local files and archives, including ZIP bombs, ZIP Slip paths, polyglots, malformed/truncated archives, and oversized APKs. Current file analysis is heuristic and capped; it does not provide complete archive safety.
- Compromised or vulnerable npm dependencies and build tooling.
- Clickjacking and unsafe content-type interpretation in the static site.
- Information a user deliberately shares by opening an external VirusTotal, WhatsApp, cybercrime.gov.in, or Chakshu handoff.

Out of scope: endpoint/browser compromise, malicious extensions, Cloudflare account compromise, reliable malware detection, sender authentication, and behavior after a user leaves KavachLens for a third party.

## Data flow

```mermaid
flowchart LR
  B[Browser local memory<br/>message text, URL, file bytes] -->|local deterministic analysis| UI[Rendered findings]
  C[Cloudflare static asset delivery] -->|HTML, JS, CSS, fonts| B
  B -. explicit user click .-> VT[VirusTotal]
  B -. explicit user click .-> WA[WhatsApp share composer]
  B -. explicit user click .-> NCRP[cybercrime.gov.in]
  B -. explicit user click .-> CH[Sanchar Saathi Chakshu]
  B -. no scan payload .-> C
```

Plain-text fallback: Cloudflare serves the application bundle to the browser. Text, URL, and file analysis occurs in browser memory. No app scan request is made. A user may click an external link; the destination then receives the ordinary request and any URL/query or share text encoded in that link.

| Handoff | Trigger and data exposed |
|---|---|
| VirusTotal URL report | User clicks a URL report link. The link identifier encodes the normalized URL; opening it tells VirusTotal that URL. |
| VirusTotal domain/IP report | User clicks a report link. The domain or IP is in the path. |
| VirusTotal upload home | User opens the generic upload page; KavachLens does not attach or submit a file. A later manual upload is governed by VirusTotal. |
| WhatsApp | User clicks the share link. The alert text is URL-encoded in the `text` query parameter and is exposed to WhatsApp. |
| cybercrime.gov.in / Chakshu | User clicks the official destination link. KavachLens does not automatically attach or submit complaint contents. The destination receives the normal browser request. |

## Verification matrix

Status definitions: **Verified** means repository evidence and an executed check are named; **N/A** means the control does not apply to this static client and why; **Not Yet Verified** means no adequate evidence is available. This is a scoped mapping to OWASP ASVS 5.0.0 and NIST SSDF 1.1, not an ASVS level claim.

| Reference / control area | Status | Evidence or gap |
|---|---|---|
| ASVS V1 architecture and threat model | Verified | This document records scope, trust boundary, handoffs, and non-goals. |
| ASVS V3 validation and encoded output / XSS | Verified | React rendering tests in `src/components/__tests__/xssRendering.test.tsx` cover hostile input, URL display, and file names; `npx vitest run`. React text interpolation is used; no `dangerouslySetInnerHTML` was found in these rendering paths. |
| ASVS V8 data protection / minimization | Verified | `index.html` has `connect-src 'none'`; `src/engine/privacyGuard.ts` blocks network APIs; Playwright smoke test monitors requests. This verifies app behavior in tested browser flows, not host-side request-log configuration. |
| ASVS V14 HTTP security headers | Verified (local preview) | Playwright checks Vite preview response headers; `public/_headers` contains the corresponding Cloudflare static-asset rules. Actual Cloudflare deployment headers have not been independently fetched in this run. |
| ASVS V15 secure coding / dependency inventory | Not Yet Verified | npm audit was run and package manifests are tracked, but no generated SBOM or component provenance attestation exists. |
| Adversarial input & ZIP/URL/Unicode boundary testing | Verified (synthetic corpus) | Unit tests in `src/engine/__tests__/urlRobustness.test.ts`, `unicodeRobustness.test.ts`, `fileRobustness.test.ts`, and `fileXray.test.ts` exercise >25 MB `file.slice()` EOCD reads, ZIP64/forged-EOCD traps, ReDoS bounds, userinfo/IPv6 URLs, and Devanagari conjunct preservation. Full third-party archive fuzzing remains unverified. |
| Synthetic held-out set independence | Not Yet Verified | `src/data/holdoutDataset.json` contains 36 labeled samples with provenance fields and the UI evaluates it separately (see [docs/EVALUATION_REPORT.md](docs/EVALUATION_REPORT.md)), but the repository does not provide a freeze date or evidence that rules were kept blind to it. |
| ASVS V2 authentication and session management | N/A | No user accounts, sessions, or authentication are implemented. |
| ASVS V4 access control | N/A | No server-side application data or authenticated resources are exposed by this static SPA. |
| ASVS V13 API and web service | N/A | The application has no application API. Static asset delivery remains a network service provided by Cloudflare. |
| NIST SSDF PO (Prepare the Organization) | Not Yet Verified | No formal organization-wide secure development policy or role training evidence is maintained here. |
| NIST SSDF PS (Protect the Software) | Verified | `package-lock.json` is committed; dependencies are installed from the npm lockfile. No secrets are required in the static app build. |
| NIST SSDF PW (Produce Well-Secured Software) | Verified | TypeScript check, Vitest, production build, CSP smoke test, and React hostile-string rendering tests are defined and executed for this source state. |
| NIST SSDF RV (Respond to Vulnerabilities) | Verified | Responsible disclosure instructions are below; dependency audits are recorded in this document. No response-time SLA is claimed. |
| ZIP bomb, ZIP Slip, and full hostile-archive resistance | Not Yet Verified | Existing code parses selected ZIP metadata; this release has no comprehensive adversarial archive corpus or memory/ratio limits proven here. |
| Independent penetration test / ASVS certification | Not Yet Verified | No independent assessor report or certification exists. |

## Dependency inventory and hygiene

Direct production and development dependencies are declared in `package.json`; exact resolved versions are pinned by `package-lock.json` (lockfile version 3). Do not hand-edit resolved dependency records. Review dependency updates and regenerate the lockfile using npm.

Direct production inventory: React / React DOM, React Three Fiber / Drei, Three.js, Lucide, and four locally bundled `@fontsource` families. Direct development and build inventory: Vite, TypeScript, Vitest, Tailwind and its Vite plugin, React Vite plugin, Wrangler, Node/React/Three type packages, `@testing-library/react`, `jsdom`, and `@playwright/test`. Exact direct versions are available from `npm ls --depth=0`; the complete resolved graph is in the lockfile.

Audit run: **2026-12-30 UTC**. Evidence from the release shell:

```text
npm audit --omit=dev
found 0 vulnerabilities

npm audit
found 0 vulnerabilities
```

This is npm advisory database output at the time run, not a guarantee that dependencies are vulnerability-free or that all supply-chain risks are covered. No SBOM has been generated for this release.

Release checks run on this source state on 2026-12-30 UTC:

| Command | Result |
|---|---|
| `npx tsc --noEmit` | Passed; no diagnostics. |
| `npx vitest run` | 5 files passed; 38 tests passed, including 3 React hostile-string rendering tests. |
| `npm run build` | Passed; Vite production build completed. |
| `npm run test:e2e -- --workers=1` | Playwright reported 1 test passed. On this Windows host the test runner session remained open after reporting `ok` and was interrupted during child-server cleanup; no natural process exit status was captured. |
| `npx wrangler deploy --dry-run` | Passed; 25 static assets read, dry run exited without deployment. |

Additional robustness verification run on **2027-01-01**: `npx vitest run` passed `9` test files (`71/71` tests) covering adversarial URL parsing, Unicode offset mapping, >25 MB sliced EOCD & forged empty-EOCD archive bounds, NCRP sanitization, and React XSS text escaping; `npx tsc --noEmit`, `npm run build`, and Playwright `npm run test:e2e -- --workers=1` (`1/1`) also passed locally. Full per-category and per-language benchmark breakdown is published in [docs/EVALUATION_REPORT.md](docs/EVALUATION_REPORT.md).

At score threshold 50, `src/data/dataset.json` (development, N=60) measured precision `1.0000`, recall `0.9250`, FPR `0.0000`, F1 `0.9610`, and mean latency `1.077 ms`. Counts: TP 37, FN 3, FP 0, TN 20.

`src/data/holdoutDataset.json` (labeled held-out, N=36) measured precision `1.0000`, recall `0.6667`, FPR `0.0000`, F1 `0.8000`, and mean latency `0.239 ms`. Counts: TP 16, FN 8, FP 0, TN 12. Language recall was EN `0.8750`, HI `0.2500`, and Hinglish `0.8750`. These are synthetic diagnostic results. Since independent freezing and tuning separation are not evidenced, the held-out label should not be treated as independently validated accuracy.

## Vulnerability reporting

Please do not publish exploit details or submit real victim data in a public issue. Report suspected security vulnerabilities privately through the repository owner’s GitHub security reporting channel (when enabled) or by contacting the maintainers through the contact information on the repository profile. Include the affected commit, reproducible steps using synthetic data, impact, and a safe proposed disclosure timeline. Do not include OTPs, credentials, Aadhaar/PAN numbers, bank statements, or real victim URLs. Maintainers will acknowledge receipt and coordinate a fix and disclosure; no response-time guarantee is currently published.

## References

- [OWASP Application Security Verification Standard 5.0.0](https://asvs.owasp.org/downloads/)
- [NIST SP 800-218, Secure Software Development Framework 1.1](https://csrc.nist.gov/pubs/sp/800/218/final)
