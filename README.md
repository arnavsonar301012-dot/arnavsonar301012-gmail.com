# AGS AI ASSISTANT

**Your Smart AI. Your Digital World.**

AGS AI ASSISTANT is a full-stack, mobile-first Progressive Web App (PWA) built with React, TypeScript, Tailwind CSS, Node.js/Express, Firebase Google Authentication, Cloud Firestore, and a modular multi-provider AI architecture powered by Google Gemini (`@google/genai`) with optional OpenAI and Anthropic Claude server adapters.

---

## Core Modules

1. **Dashboard Home & AI Search**: Welcome workspace, quick AI search bar, quick actions, recent conversations, notifications popover, and live provider/model status.
2. **AI Chat & Multimodal Assistant**: Multi-model switching, Server-Sent Events (SSE) streaming, Markdown + code syntax rendering, image understanding, PDF document analysis, voice dictation, text-to-speech, regenerate response, prompt bookmarking, and `.txt` / `.md` / `.json` / `.pdf` conversation export.
3. **AI Creative Studio**: AI Image Generator, AI Photo Editor, Background Removal, AI Logo Maker, AI Thumbnail Assistant, and AI Video Script Generator. Displays transparent server configuration alerts if image synthesis permissions are not configured on the server key.
4. **AI Coding Lab**: HTML, CSS, JavaScript, Python, Code Debugger, Code Explainer, and Website Generator featuring a strict CSP-hardened `sandbox="allow-scripts"` live `<iframe>` preview (isolated from `allow-same-origin` and host credentials).
5. **YouTube Creator Studio**: High-CTR Titles, SEO Descriptions, Hashtags, Tags, Shorts Ideas, Video Scripts, Thumbnail Prompts, Full SEO Packages, and native Hindi/Marathi/English creator output.
6. **AI Study Assistant**: Maths Explanations, Science Explanations, PDF Learning Assistant, Notes Generator, Quiz Generator, Language Learning, and Homework Explanations with PDF/TXT export.
7. **AI Translator**: English, Hindi (`हिन्दी`), Marathi (`मराठी`), and global languages with automatic language detection, register controls, voice dictation, and native-accent TTS playback.
8. **Smart Tools Suite**: Live QR Code Generator (`qrcode`), deterministic recursive-descent Scientific Calculator (no `eval()`), Unit Converter, AI Text Summarizer, persistent Firestore Notes (TXT/PDF export), and Favorite Prompts.
9. **Protected Admin Console**: Server- and Firestore-enforced administrator view (`isAdmin`) for monitoring registered users, AI request & token usage, provider readiness, feature/model availability toggles, daily token caps, and error logs.
10. **Multilingual UI**: Full interface switcher for English, Hindi (`हिन्दी`), and Marathi (`मराठी`) persisted per user in Firestore.

---

## Architecture & Security

- **Zero Client API Keys**: All AI provider secrets (`GEMINI_API_KEY`, optional `OPENAI_API_KEY` and `ANTHROPIC_API_KEY`) stay strictly inside the Node.js server environment and are routed through `/server/modelRouter.ts`.
- **Firebase ID Token Verification**: Every `/api/ai/*` and `/api/admin/*` endpoint verifies the `Authorization: Bearer <idToken>` header using Firebase Admin Auth (`verifyIdToken`).
- **Firestore Security Rules**: Enforced in `firestore.rules` so users can only read/write their own `conversations`, `messages`, `userSettings`, `usageRecords`, `notes`, and `favoritePrompts`. Only verified admins (`email_verified == true`) can inspect global telemetry or modify `appConfig`.
- **Safe Sandboxed Preview**: Coding Lab previews render inside `<iframe sandbox="allow-scripts" />` with an injected `Content-Security-Policy` blocking parent access and outbound network requests.

---

## Local Setup & Environment Variables

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment secrets (never commit real keys):
   - `GEMINI_API_KEY`: Required Google Gemini API key for chat, PDF analysis, coding, and studio modules.
   - `OPENAI_API_KEY` *(optional)*: Enables GPT-4o & GPT-4o Mini in the model selector.
   - `ANTHROPIC_API_KEY` *(optional)*: Enables Claude Sonnet 4.5 & Claude Haiku 4.5 in the model selector.
   - `ADMIN_EMAILS` *(optional)*: Comma-separated list of verified admin email addresses authorized for `/api/admin/*`.
3. Verify unit tests, Firestore rules, lint, and production build:
   ```bash
   npx tsx --test src/shared/core.test.ts
   npx eslint firestore.rules
   npm run lint
   npm run build
   ```
4. Start the full-stack server on port `3000`:
   ```bash
   npm run dev
   ```

---

## Testing on an Android Phone (PWA & Mobile Browser)

1. Open your deployed HTTPS URL (or forwarded port `3000` preview URL) in **Google Chrome on Android**.
2. **Sign In**: Tap **Sign in with Google** and authorize with your Google account.
3. **Install as a Native-Style App (PWA)**:
   - Wait a few seconds for the **Install App** button in the top bar (or open Chrome's `⋮` menu → **Add to Home screen** / **Install app**).
   - Launch **AGS AI** from your Android Home Screen to verify standalone fullscreen mode (`display: standalone`), splash transition, and 5-tab mobile bottom navigation (`Home`, `AI Chat`, `AI Tools`, `History`, `Profile`).
4. **Test Offline Support & Smart Tools**:
   - Switch Airplane Mode **ON** on your phone while the app is open.
   - Confirm the amber **Offline Mode** banner appears and offline Smart Tools (Calculator, Unit Converter, QR Generator) continue working smoothly.
5. **Test Voice & Multilingual Support**:
   - Open **Profile → Interface Language** and switch between **English**, **हिन्दी (Hindi)**, and **मराठी (Marathi)**.
   - Tap the microphone icon in AI Chat or AI Translator to test Android Chrome speech dictation and **Listen** TTS playback.
