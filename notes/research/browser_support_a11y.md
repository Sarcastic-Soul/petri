# Browser support, accessibility and test plan

Written 2026-11-29. Deadline 2027-01-11. Target: Next.js on Vercel, agent runtime in the visitor's browser.
Confidence tags: [V] checked on a primary page, [S] secondary source or one source only, [?] could not confirm.

## 1. Recommended support policy

Three tiers. Say them in the README and in the in-app help.

- **Tier 1 (full, tested in CI):** latest stable Chrome, Edge, Firefox and Safari (macOS 26+/iOS 26+), plus Chrome on Android. Latest means the current major and one before it.
- **Tier 2 (should work, spot-checked):** Safari 16.4 to 25 (macOS and iOS), Samsung Internet (any build from 2025+), Brave (latest). Core chat and dashboard work. Optional features may be off.
- **Tier 3 (not supported, show a message):** anything without module workers, `<dialog>`, `MessageChannel`, `crypto.subtle` (so: Safari below 15.4, Firefox below 114, any plain-HTTP page except localhost).

Why Safari 16.4: it is the first Safari with module workers + `<dialog>` + Web Crypto + `structuredClone` together. Why not Safari 17+ only: iOS users on 16.x get stuck on old iPhones (iOS 26 needs an iPhone 11 or newer). Cost of supporting is small because the runtime is plain ES modules.

Do not require any of these: WebGPU, Prompt API, WebMCP, localhost access, Trusted Types. All are optional.

### Graceful-degradation table

| Feature | Works in | Fallback when missing | In-app message (short) |
|---|---|---|---|
| Cross-origin `fetch` + CORS | all | none needed | "That site blocked the request." |
| Hidden bridge iframe (reads) | all, if the partner page needs no cookies | popup bridge (runtime does this after 10 s) | "Opening the partner site in a window to read data." |
| Partner login inside the hidden iframe | Chrome regular mode only (3rd-party cookies still on) | do reads without login; do logged-in work in the popup | "Sign in happens in the partner window." |
| Popup for write actions | all, if opened in the click | in-page dialog with "Open action site" button (runtime has it); keep the dialog visible on blocked popup | "Allow pop-ups for this site, then press the button again." |
| `localStorage` key (BYOK) | all | `sessionStorage`, then memory only | "Key will be forgotten when you close this tab." |
| Blob/module Web Worker + CSP | all | skip coded tools, run LLM-only | "Sandboxed tools are off in this browser." |
| Trusted Types | Chrome 83+, Safari 26+, Firefox 148+ | runtime already guards with `?.`; keep the policy name | none (silent) |
| Web Crypto (SHA-256, P-256) | all, HTTPS only | runtime has a JS SHA-256 fallback for HTTP; P-256 has none, so block on HTTP | "Open this site over HTTPS." |
| Streaming `fetch` (SSE) | all | non-streaming request | none |
| WebGPU / WebLLM | Chrome/Edge desktop, Safari 26+, Firefox Win + Apple Silicon Mac | hosted LLM via visitor key | "On-device model not available here. Use a key." |
| Chrome Prompt API | Chrome 148+ desktop only | hosted LLM | same as above |
| Local model via `http://localhost` (Ollama) | Chrome/Edge 142+ with prompt, Firefox with prompt | paste Ollama tunnel URL (HTTPS) or hosted LLM | "Allow local network access when asked, or use a key." |
| WebMCP (`modelContext`) | Chrome origin trial only | feature-detect, do nothing | none |
| `ariaNotify` | Chrome 141+ (?), Safari 27+ | `aria-live` region (use this as the main method) | none |

Capability panel (Settings > "This browser"): show a row per feature with Ready / Limited / Off and one line of cause. Probe in this order: `isSecureContext`, `typeof Worker`, `crypto.subtle`, `navigator.gpu?.requestAdapter()` (must return non-null), `LanguageModel.availability()`, `document.modelContext ?? navigator.modelContext`, a test `localStorage` write in try/catch, a loopback probe only after a click.

## 2. Current browser versions (late Nov 2026)

| Browser | Stable now | Date | Source |
|---|---|---|---|
| Chrome | 158 (159 due 2026-12-01) | 158: 2026-11-17 | chromiumdash schedule API [V] |
| Edge | 158 (158.0.4370.33) | 2026-11-19 | releasebot, not Microsoft [S] |
| Firefox | 161 (next 2026-12-04) | 2026-11-24 | whattrainisitnow, product-details [V] |
| Safari / iOS | 27.1 (27.0 released 2026-09-14, 27.1 on 2026-10-23) | | Apple security page, MacRumors [S] |
| Brave | 1.100.58 on Chromium 158 | ~2026-11-19 | WindowsForum/Neowin [S] |
| Samsung Internet | 29.x / 30.x; Android Chromium base not published [?] (Windows 30.0 uses M143) | | Samsung dev notes |

Facts that change planning:
- Chrome moved to a **2-week** release cycle with Chrome 153 on 2026-09-08. "Last 2 versions" now means about 4 weeks of history, so use a version floor (Chrome/Edge 130+, Firefox 128 ESR+) instead of "last 2". [V] https://developer.chrome.com/blog/chrome-two-week-start
- Firefox ships every 2 weeks too (159 on 10-27, 160 on 11-10, 161 on 11-24). ESR is 153.8. [V]
- Safari 26 was Sept 2025; Safari 27 is out. Playwright 1.65 bundles WebKit 27.2, Chromium 158, Firefox 159. [S] https://playwright.dev/docs/release-notes

## 3. Findings per feature

### 3.1 How the runtime stores keys and uses frames (read from the repo)
- Visitor key lives in `localStorage` key `nsweb-byok-profiles-v1` (max 12 profiles) on the **caller's own origin**. Per-tab choice in `sessionStorage`. A cookie mirror (`nsweb_byok_profiles_v1`, SameSite=Lax) is written **only on loopback** hosts. (`runtime/byok.js`)
- So the key is first-party storage. Third-party partitioning does **not** touch it. What can hit it: Safari's 7-day script-storage cap (below), private windows, and "clear site data".
- The bridge iframe (`action-transport.js`) is created by the caller with `sandbox="allow-scripts allow-same-origin"`, `hidden`, `src` = partner `bridge/action-bridge.html`. Handshake is `postMessage` then a `MessageChannel`. `postMessage` and `MessageChannel` are **not** affected by storage partitioning. [V] (Chrome page: "Cross-site iframe postMessage() is not changed")
- Partner discovered actions use `credentials: "omit"` or `"same-origin"` (`discovered-actions.js`, `form-actions.js`). No partner cookie is needed for reads. Good.
- Write actions use `window.open(url, "_blank", "popup,width=700,height=650")` inside a button `onclick` in a `<dialog>`. The bridge checks `window.top === window && window.opener`.
- No ECDSA found in `runtime/*.js`, only `crypto.subtle.digest("SHA-256")` for PKCE and a hash check for coded tools. [V] If you add signing, P-256 ECDSA works in all Tier 1 and Tier 2 browsers.

### 3.2 Third-party storage and cookies vs the hidden bridge iframe
- **Chrome:** third-party cookies stay ON by default in regular windows. Google dropped the phase-out and Privacy Sandbox. Incognito blocks them. [S] https://privacysandbox.google.com/blog/privacy-sandbox-next-steps. **Storage partitioning** (localStorage, IndexedDB, BroadcastChannel, SharedWorker, service workers) is on for everyone since Chrome 115. [V] https://privacysandbox.google.com/cookies/storage-partitioning
- **Firefox:** Total Cookie Protection (per-site cookie jars) is default on desktop; localStorage, IndexedDB, BroadcastChannel are partitioned. [V] https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_partitioning. A June 2026 proposal would drop the older modes; TCP stays. [S]
- **Safari / iOS:** all third-party cookies blocked, no exceptions except Storage Access API and a temporary popup fix; third-party localStorage/IndexedDB partitioned and ephemeral; **script-writable storage (localStorage, IndexedDB) deleted after 7 days without user interaction** with the site. [V] https://webkit.org/tracking-prevention/
- **Brave:** Shields block third-party cookies and third-party storage by default; frames get ephemeral partitioned storage keyed on the top-level site, cleared shortly after the site closes. [S] https://brave.com/privacy-updates/7-ephemeral-storage
- **Effect on the bridge:** the partner's iframe sees an empty, partitioned jar under your site. It cannot see the partner's login. Public reads work. Reads that need a partner session will fail on Safari, Firefox, Brave, and Chrome Incognito. Never depend on partner cookies in the frame. Writes go to the top-level popup, where cookies are first-party. This design is correct. Do not "fix" it with `requestStorageAccess()` (needs a user gesture and prompts on Safari/Firefox).
- **Bridge page must not use `localStorage` for state** (it would be partitioned and reset per caller). Keep it stateless; let the caller hold state.
- `X-Frame-Options` or `frame-ancestors` on `bridge/` would break the frame. The repo says to omit them there. [V] `references/bundle_and_hosting.md`
- Your own Vercel app, if also used as a partner: send no `frame-ancestors` on `/bridge/*` only; keep `frame-ancestors 'none'` elsewhere.

### 3.3 Popups and user activation
- `window.open` must run in the click handler, with no `await` before it. All engines drop "transient activation" after a short, browser-chosen time and `window.open` consumes it. MDN gives no number; WebKit says "a few seconds, maybe". Chrome ~5 s is commonly cited but I could not confirm; Safari is the strictest in practice. [S] https://webkit.org/blog/13862/the-user-activation-api/ , https://developer.mozilla.org/en-US/docs/Web/Security/User_activation
- The runtime's `<dialog>` button flow is right: the popup opens in the real click. Keep it. If you add a path where an LLM step finishes first, show the dialog and let the visitor click; do not call `window.open` after the model returns.
- Pattern if the URL is not known yet: `const w = window.open("about:blank", "_blank", "popup,...")` in the click, then `w.location = url` later. Then the bridge's `window.opener` check still works.
- Blocked popup returns `null`. Runtime already shows "Allow popups..." text. Add a plain link `target="_blank"` fallback only for read-only pages (a link has `noopener`, so the handshake fails).
- **COOP trap:** do not send `Cross-Origin-Opener-Policy: same-origin` on the caller page. It puts a cross-origin popup in a new browsing-context group, `window.opener` is null in the partner, and the handshake never completes. Use `same-origin-allow-popups` or none. Vercel sends no COOP by default. [V] https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Opener-Policy
- Also avoid COEP `require-corp` (breaks the iframe unless the partner sends CORP) unless you need `SharedArrayBuffer`. WebLLM does not.
- Mobile: a "popup window" is a new tab. The caller tab goes to background; iOS may freeze timers and kill streams. The 3-minute write limit and the 120 s handshake can expire. Resume on `visibilitychange`, and show "Return here when done".

### 3.4 Local Network Access (https page to `http://localhost`, e.g. Ollama)
- Chrome 142 (late Oct 2025) put a permission prompt in front of requests from public sites to private or loopback addresses. [V] https://developer.chrome.com/blog/local-network-access
- Chrome 145 split it into `local-network` and `loopback-network` (old name is an alias). Default Permissions-Policy is `self`, so a cross-origin iframe needs `allow="local-network; loopback-network"`. 146 added policies. 147 added WebSocket and WebTransport. 156 (2026-10-20) removed the enterprise opt-out. [S] https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access , https://www.superchargebrowser.com/library/chrome-156-local-network-access.md
- Chrome says to pass `targetAddressSpace: "loopback"` in `fetch` for `http://` loopback targets, and to trigger it from a click. Do not query the legacy permission name (crashed old renderers). [V]
- Safari: no prompt; HTTPS page to `http://localhost` is blocked as mixed content in the reports I found; `targetAddressSpace:"loopback"` threw TypeError on Safari 26.2 (fix filed Dec 2025). [S] https://bugs.webkit.org/show_bug.cgi?id=304164 . Treat Safari as "no local model".
- Firefox: LNA gating is on a gradual rollout from about Firefox 151 (pref `network.lna.enabled`). Expect a prompt. [S] support.mozilla.org page (would not load; from search snippet).
- Brave: localhost access from public sites is **off by default**, no prompt for most sites. The user must allow it at `brave://settings/content/localhostAccess`. [V] https://brave.com/privacy-updates/27-localhost-permission/
- Ollama also needs `OLLAMA_ORIGINS=https://your-app.vercel.app` or its CORS check fails. [S]
- Policy: local models are "Chrome/Edge desktop, Firefox, with a click and a prompt". Tell Brave and Safari users to use a key. Alternative: an HTTPS tunnel URL the visitor pastes.

### 3.5 In-browser AI
- **WebGPU** (per the gpuweb status wiki, edited 2026-10-02) [V] https://github.com/gpuweb/gpuweb/wiki/Implementation-Status:
  - Chromium: Windows/Mac/ChromeOS since 113; Android 12+ (ARM/Qualcomm/Intel) since 121; Linux Intel Gen12+ since 144; NVIDIA on Wayland since 147; other Linux behind a flag.
  - Firefox: Windows since 141; Apple Silicon Mac since 145 (macOS 26) and 147 (all macOS); Linux and Intel Mac Nightly only; Android behind a flag.
  - Safari: on by default in 26 (macOS, iOS, iPadOS, visionOS). Needs the OS 26 release.
  - Samsung Internet: not documented [?].
- **iOS memory:** Safari kills the tab around a ~2 GB WebContent limit (single report), single buffer cap about 716 MB on one iPhone (single report), and WebLLM crashed on a Mac Safari at higher memory in a 2026 bug. Feature-detecting `navigator.gpu` is not enough. [S] https://developer.apple.com/forums/thread/822200 , https://bugs.webkit.org/show_bug.cgi?id=311598. Policy: on iOS offer only a tiny model (under ~1 GB) or hide the option. Check `adapter.limits.maxBufferSize` and `maxStorageBufferBindingSize` before loading.
- **Chrome Prompt API:** stable for web pages since **Chrome 148** (2026-05-05), desktop only (Windows 10/11, macOS 13+, Linux, ChromeOS Chromebook Plus). Not Android/iOS. Needs more than 4 GB VRAM or 16 GB RAM + 4 cores, and 22 GB free disk; first use downloads the model. Not in Web Workers. Cross-origin iframes need `allow="language-model"`. Docs still say "being developed"; Mozilla, Apple, Microsoft opposed it. Call `LanguageModel.availability()` first. [V] https://developer.chrome.com/docs/ai/prompt-api
- **WebMCP:** Chrome **origin trial** M149 to M156 plus a flag. Not stable. Getter moved to `document.modelContext` in the May 2026 draft; `navigator.modelContext` is a deprecated alias. Gated by the `tools` Permissions-Policy (`self`; cross-origin frames need `allow="tools"`). No Edge/Firefox/Safari position found. Playwright 1.64 added `page.webmcp` for tests. [V/S] https://developer.chrome.com/docs/ai/webmcp . Feature-detect both names. It will not work for ordinary visitors, so use it only as a bonus for the demo.

### 3.6 Trusted Types, workers, crypto
- Trusted Types: Chrome 83, Safari 26, Firefox 148 (2026-02-24). Baseline "newly available" since Feb 2026. Available in workers. [V] https://developer.mozilla.org/en-US/docs/Web/API/Trusted_Types_API , https://developer.mozilla.org/Firefox/Releases/148. On Safari 16.4-25 and Firefox <148 the CSP directive is ignored and `trustedTypes` is undefined; the runtime already uses `globalThis.trustedTypes?.createPolicy`. Keep policy name `agentify-website` exactly, or `trusted-types agentify-website` in CSP will reject it.
- Blob module Workers: Chrome 80, Safari 15, Firefox 114. CSP worker headers are honoured everywhere. If Next.js sets a page-wide CSP, serve `sandbox-worker.js` from `public/` with its own header in `next.config` `headers()` (the file-specific header must be exact).
- Do not use `for await (... of readableStream)` or `ReadableStream.from()`: Safari only got them in 27. Use `getReader()` loops. [V] Safari 27 notes https://developer.apple.com/documentation/safari-release-notes/safari-27-release-notes.md
- `crypto.subtle` and `crypto.randomUUID` need a secure context. Vercel is HTTPS. localhost counts as secure.

## 4. Mobile (iOS Safari first)
- Popups open as tabs; the caller is backgrounded and can be frozen or reloaded (page may reload during generation on iPhone [S]). Persist chat state to `sessionStorage` after each turn and restore on load.
- Hidden iframe works, but iOS blocks everything third-party in it. Same rules as 3.2.
- `window.open` after any `await` is blocked. Keep the click flow.
- WebGPU memory: see 3.5. Do not auto-load a model on mobile. Ask first, show size.
- 7-day ITP cap: returning visitors after a week lose the key. Say so in the key panel and on empty state: "Your key is stored only in this browser."
- Layout: 320 px minimum width, 16 px gutters, no horizontal page scroll. Use `100dvh` (not `100vh`) for chat so the keyboard and URL bar do not hide the composer. `env(safe-area-inset-bottom)` padding on the composer. Inputs at 16 px font (iOS zooms below that). Touch targets 44 px (24 px is the WCAG floor).
- Graphs and trees: on narrow screens switch to a list or table view of the same data. Never rely on hover.
- Consent dialog as a bottom sheet on mobile; `<dialog>` with `showModal()` is fine on Safari 15.4+.

## 5. Accessibility checklist (WCAG 2.2 AA, chat + dashboard)

Focus and dialogs
- [ ] Consent card: move focus in on open (runtime already does this), trap it (`<dialog>.showModal()` does), `Escape` cancels, return focus to the trigger on close. Label with `aria-labelledby`, describe with `aria-describedby`. Do not auto-dismiss on a timer (2.2.1).
- [ ] Never hide the focused element under a sticky composer or header (2.4.11 Focus Not Obscured).
- [ ] Visible focus ring, 2 px, 3:1 against neighbours (2.4.7, 1.4.11).
- [ ] Skip link; one `<h1>`; landmarks: header, nav, `main`, `aside`.

Streaming chat
- [ ] Message list in `role="log"` (implied `aria-live="polite"`, `aria-atomic="false"`). Do not make the whole log `assertive`.
- [ ] Do not announce each token. Append tokens to a visually updating node outside the live region, then add the finished message to the log once. Use a separate `role="status"` line for "Thinking..", "Calling partner X", "Done". Debounce to one update per ~1 s.
- [ ] Errors and consent requests: `role="alert"` once.
- [ ] Stop/Retry buttons keyboard reachable; Enter sends, Shift+Enter newline (and say so).
- [ ] Optional: `element.ariaNotify()` as an extra where present (Baseline 2026 newly available; Safari 27). `aria-live` wins over it. Do not rely on it. [V] https://developer.mozilla.org/en-US/docs/Web/API/Element/ariaNotify
- [ ] Target size at least 24 x 24 CSS px (2.5.8). Dragging has a button alternative (2.5.7). Help and "contact" link in the same place on every page (3.2.6). No re-asking info already entered (3.3.7). No cognitive test for login (3.3.8).

Graphs and trees (trace view, network map)
- [ ] Tree: `role="tree"`/`treeitem` with arrow keys, Home/End, `aria-expanded`, roving `tabindex` (one tab stop). Or use nested `<ul>` with `<button>` toggles (simpler and less risky).
- [ ] Every chart has a text alternative: a title, a one-line summary (`<figcaption>`), and a data table behind a "Show as table" toggle. SVG: `role="img"` + `aria-labelledby`.
- [ ] Charts: do not use colour alone; add shape, pattern, or direct labels (1.4.1). 3:1 for graph marks and 4.5:1 for text (1.4.3, 1.4.11). Test in dark mode as well.
- [ ] Tooltips show on focus as well as hover, are dismissible and hoverable (1.4.13).

Motion, zoom, colour
- [ ] `@media (prefers-reduced-motion: reduce)`: no typewriter effects, no pulsing, no auto-scroll animation; stream text still appears. Pause button for any animation over 5 s (2.2.2).
- [ ] 400% zoom and 320 px reflow, text spacing override do not clip (1.4.10, 1.4.12). Use `rem` not `px` for text.
- [ ] `prefers-color-scheme` supported; `forced-colors` does not hide borders (use `outline`/`border`, not box-shadow, for focus).
- [ ] `lang` on `<html>`; `lang` on partner text if different.

Forms and keys
- [ ] Labels visible and programmatic; `autocomplete` on fields; API key input: `type="password"` with a Show toggle and `autocomplete="off"`. Errors linked by `aria-describedby`.

EAA relevance
- The European Accessibility Act (Directive 2019/882) applies from **2025-06-28** to consumer e-commerce, banking, e-books, and some communication services. Microenterprises (under 10 staff and up to EUR 2m turnover) are exempt for services. A hackathon demo is not a regulated service, but judges like to see it, and a partner site that sells in the EU is in scope. [S] https://www.deque.com/blog/en-301-549-v4-1-1-is-final-what-changed-what-it-means-and-what-you-should-do/
- EN 301 549 v4.1.1 was published 2026-09-02 and moves the EU baseline from WCAG 2.1 AA to **WCAG 2.2 AA**. Official Journal citation was expected around late Nov 2026 [S]. Aim at WCAG 2.2 AA now.
- Add an "Accessibility" page: standard targeted, known gaps, contact. This is cheap and reads well in the Devpost write-up.

## 6. Test plan

### Tools
- **axe-core** 4.14 (npm `axe-core`) and **@axe-core/playwright** (latest I could verify 4.11.x; check npm). Enable tags `wcag2a wcag2aa wcag21aa wcag22aa best-practice`. The `target-size` rule only runs with the 2.2 tag set. [S]
- **Lighthouse** (Chrome DevTools or `lighthouse` CLI): a11y score, plus perf. Needs a human check on top; it finds about a third of issues.
- **pa11y / pa11y-ci**: HTML CodeSniffer run in CI against 3 to 5 URLs. Run alongside axe, since the two catch different things.
- Manual: keyboard-only pass of the full demo; VoiceOver (macOS Safari, iOS Safari), NVDA with Firefox or Chrome on Windows; 200% and 400% zoom; `prefers-reduced-motion` toggle; Windows High Contrast / forced colors.
- Playwright `toMatchAriaSnapshot()` for the chat log and consent dialog structure. Note: 1.57 removed `page.accessibility`; 1.65 changed accessible-name computing, so pin the version. [V]

### Playwright projects (pin `@playwright/test` 1.65.x; browsers: Chromium 158, Firefox 159, WebKit 27.2)
| Project | Use |
|---|---|
| `chromium` | desktop Chrome; also run with `channel: "chrome"` and `"msedge"` for Edge |
| `firefox` | desktop Firefox |
| `webkit` | desktop Safari engine (not real Safari: no ITP, no Safari UI) |
| `Pixel 7` (devices) | Chromium mobile emulation |
| `iPhone 15` (devices) | WebKit mobile emulation (viewport, touch only) |
| `a11y` | Chromium, axe run on each route and each dialog state |
| `chromium-no-3pc` | Chromium with third-party cookies blocked (launch arg or context setting): proves the bridge still works without partner cookies |

Cross-site tests: run 3 hosts on different origins (`127.0.0.1`, `localhost`, `[::1]`, as the repo notes) so storage partitioning is real. Add `Cross-Origin-Opener-Policy` header check to a smoke test (must not be `same-origin`).
Playwright cannot show ITP, popup-blocker timing on real iOS, or iOS memory kills. Those need real devices.

### Real Safari / iOS
- Own Mac + iPhone is best: Safari > Settings > Advanced > Develop; iPhone Web Inspector over cable. Test the popup flow, key persistence, bridge frame, WebGPU gate.
- BrowserStack: I could not confirm a permanent free real-device tier. The offers I found are trials, and Playwright on real iOS Safari is on Automate. An open-source programme exists [?]. Check https://www.browserstack.com/pricing?product=live . LambdaTest (now TestMu AI): free plan seems to be simulators and limited credits; real devices appear paid. [S] Use trials for one final run before submission, not as the main plan.
- Fallback: Safari Technology Preview on a Mac, and iOS Simulator in Xcode (free, a Mac is needed).

### Pre-submission matrix (manual, 30 min)
Chrome 158, Firefox 161, Safari 27 macOS, iPhone Safari, Android Chrome, Brave. For each: chat answer, one read through the bridge, one write through the popup, consent card by keyboard, key survives reload, capability panel text is correct.

## 7. Open items I could not confirm
- Samsung Internet Android Chromium base and WebGPU state.
- Exact transient-activation length per engine.
- Whether Firefox 161 already prompts for localhost on all installs (rollout from 151 is "gradual").
- Whether `ariaNotify` shipped stable in Chrome (sources conflict; MDN says Baseline 2026).
- WebKit changes for third-party iframes in Safari 27 (release notes read up to char 100,000 of 117,000; nothing on storage found).
