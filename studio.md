# Lakefront Studios - Portfolio Implementation Plan

## 1. Codebase Summary

After conducting a deep-dive architectural review of `~/OneDrive/Desktop`, the core nature and true complexity of the 5 targeted projects have been properly identified:

| Project Name | Folder Path | Description | Tech Stack |
| :--- | :--- | :--- | :--- |
| **Whisper App** | `SeniorDesign/whisper-transcription-app` | Prototype built to empirically measure the battery drain and hardware impact of running local AI on mobile. | React Native, Expo, Whisper AI (C++) |
| **FixFlow (CoFix)** | `Projects/FixFlow` | Multimodal AI home maintenance assistant with a strictly decoupled, UX-agnostic architecture. | React Native, Supabase Edge Functions, Gemini API, RevenueCat |
| **Dealify (FlipLens)**| `Projects/Dealify` | Production SaaS starter utilizing edge computing for ETL data pipelines and atomic credit ledgers. | Next.js, Prisma, Supabase, Cloudflare Workers |
| **AutoReddit** | `Projects/AutoReddit` | Autonomous cron-scheduled pipeline that scrapes, voices, renders, and uploads short-form video. | Python, Playwright, Gemini TTS, FFmpeg |
| **PodTube** | `Projects/PodTube` | Offline-first mobile podcast client resolving YouTube streams via a serverless Azure backend. | Expo (React Native), SQLite, Azure Functions (Python), yt-dlp |

---

## 2. Top 5 Selected Projects (Deep-Dive Narratives)

These are the highly accurate, technically dense narratives for the portfolio based on the underlying source code and architectural specs.

### 1. Project: Whisper App — On-Device AI Profiler
* **Narrative:** "An academic-grade diagnostic tool built to empirically measure the battery drain and thermal impact of running Local LLMs (Whisper C++) directly on iOS and Android hardware."
* **Tagline:** On-device AI performance & battery profiling.
* **Tech Stack:** React Native, Expo, Whisper AI (C++ Bindings)
* **Key Features:** Real-time on-device transcription, live battery consumption analytics, processing time vs. audio length charting, and multi-model benchmarking (Tiny/Base/Small).
* **Why it's impressive:** Moves beyond simply "using" an API by rigorously benchmarking the hardware impact of local models—proving the viability of offline processing for privacy-critical applications.

### 2. Project: FixFlow (CoFix) — AI Repair Diagnostics
* **Narrative:** "An AI-powered home maintenance assistant featuring a highly modular, UX-agnostic architecture and multimodal visual diagnostics."
* **Tagline:** Multimodal AI diagnostics & structured home repair.
* **Tech Stack:** React Native, Supabase (Edge Functions, Postgres, RLS), Gemini API, RevenueCat
* **Key Features:** Strict hook-driven state separation (presentation vs. logic), multimodal image analysis for automated plumbing/electrical diagnostics, dynamic DIY step generation, and full RevenueCat entitlement workflows.
* **Why it's impressive:** Showcases a masterclass in modern mobile architecture—completely decoupling UI presentation from business logic while integrating cutting-edge multimodal LLM capabilities and secure Edge Functions.

### 3. Project: AutoReddit — Headless Media Pipeline
* **Narrative:** "A fully autonomous, cron-scheduled media pipeline that scrapes, rewrites, voices, and renders viral short-form video content without human intervention."
* **Tagline:** Zero-touch TikTok & Reels generation.
* **Tech Stack:** Python, Playwright, Gemini Flash (Text & TTS), FFmpeg, SQLite
* **Key Features:** Unattended Reddit browser scraping, AI-driven script summarization, programmatic ASS subtitle rendering over gameplay footage, and automated chunking/publishing via Cron on Linux/WSL.
* **Why it's impressive:** Demonstrates complete mastery over native media processing pipelines (FFmpeg), robust error handling in headless environments, and end-to-end autonomous API orchestration.

### 4. Project: Dealify (FlipLens) — Distributed Edge SaaS
* **Narrative:** "A highly scalable B2B SaaS architecture showcasing distributed edge computing, atomic transactions, and strict database integrity."
* **Tagline:** Production SaaS architecture with Edge ETL processing.
* **Tech Stack:** Next.js (App Router), Prisma, Supabase, Cloudflare Workers
* **Key Features:** Cloudflare Durable Objects for distributed job locking, background ETL workers running at the edge, atomic credit ledger debits, and a Turbopack-enabled monorepo structure.
* **Why it's impressive:** Proves the ability to architect enterprise-grade, serverless data pipelines that execute securely at the edge outside of the traditional Node.js runtime.

### 5. Project: PodTube — Audio Streaming Infrastructure
* **Narrative:** "A lightweight, offline-first mobile podcast client that resolves raw YouTube audio streams to bypass video bandwidth limits in low-connectivity areas."
* **Tagline:** Bandwidth-optimized, offline-first audio streaming.
* **Tech Stack:** Expo (React Native), SQLite, Azure Functions (Python V2), yt-dlp
* **Key Features:** Serverless Azure Python backend utilizing yt-dlp to resolve streams, native SQLite caching for channels/episodes, background audio playback (`expo-av`), and local file downloads.
* **Why it's impressive:** Blends enterprise cloud infrastructure (Azure) with deep native mobile capabilities like offline file system management and background execution.

---

## 3. Design System

### Brand Identity
* **Vibe:** Premium, modern, industrial-chic, confident.
* **Color Palette:**
  * **Lakefront Blue:** `#1A365D` (Deep, grounding primary)
  * **Steel Gray:** `#4A5568` (Industrial accents)
  * **Calatrava White:** `#F7FAFC` (Clean, stark backgrounds)
  * **Sunset Orange:** `#DD6B20` (Vibrant accent for CTA/Highlights)
* **Typography:**
  * **Headings:** `Inter` or `Space Grotesk` (Bold, architectural feel)
  * **Body:** `Geist` or `Roboto Mono` (Clean, technical readability)
* **Layout Style:** Asymmetric grid systems echoing modern architecture. Large, edge-to-edge imagery with stark whitespace.

### Visual Motifs
* **Calatrava Wings:** Subtle, sweeping UI curves opening upon scroll.
* **Lake Michigan:** Fluid, slow-moving SVG wave gradients in the background footer.
* **Industrial Steel:** Thin, crisp 1px borders and monospaced data-tags bridging organic elements.

---

## 4. Remotion Graphics Plan

**Hero Animation (Ambient Intro):**
* **Concept:** Abstract wireframe of the Milwaukee skyline transforming into data particles that form the Lakefront Studios logo.
* **Duration:** 6 seconds (loopable).
* **Motion Style:** Smooth easing, high framerate (60fps), minimalist dark-mode aesthetic.

**Project Animations (Hover/Detail views):**
1. **Whisper App:** A 3D mock device screen typing out transcriptions in real-time alongside a live, fluctuating battery drain and performance chart.
2. **FixFlow:** A dynamic blueprint animation where an uploaded photo of a broken pipe is structurally scanned and overlaid with AI diagnostic nodes and cost estimations.
3. **AutoReddit:** A split-screen showing a raw text feed instantly compiling into an audio waveform and vertical video timeline with rendered ASS subtitles.
4. **Dealify:** A fast-moving ledger updating numbers with green/red flashes, zooming out to a Cloudflare global network map processing ETL jobs.
5. **PodTube:** A sleek, rotating vinyl/audio UI element with simulated sound-wave frequency bars and an offline download progress ring.

---

## 5. Technical Architecture

### Stack
* **Framework:** Next.js 15 (App Router)
* **Styling:** Tailwind CSS v4, Framer Motion
* **Video/Assets:** Remotion for programmatic video generation embedded as MP4/WebM.
* **Deployment:** Vercel

### Pages & Sections (Single Page Architecture)
1. **Hero Section:** Full viewport height. Remotion ambient background loop. Bold typography with the studio name and value proposition.
2. **About/Vibe:** A brief mission statement blending engineering precision with Great Lakes design aesthetics.
3. **Selected Works (The Top 5):**
   * Sticky scroll layout. As the user scrolls, the left pane sticks with the Project Title/Narrative, while the right pane scrolls through high-res screenshots and Remotion video loops.
4. **Footer:** Contact details overlaying the animated Lake Michigan wave motif.

---

## 6. Step-by-Step Implementation Plan

**Agent Checklist:**

- [ ] **Step 1: Scaffolding**
  - Run `npx create-next-app@latest lakefront-portfolio --typescript --tailwind --app --src-dir`
  - Install dependencies: `framer-motion`, `lucide-react`, `clsx`, `tailwind-merge`.
- [ ] **Step 2: Remotion Setup**
  - Initialize Remotion in a parallel directory or within a monorepo setup to render MP4s to the `public/` directory.
  - Create the `HeroSkyline` and `ProjectShowcase` compositions.
- [ ] **Step 3: Design Tokens**
  - Configure `tailwind.config.ts` with the specific Milwaukee color palette and typography.
- [ ] **Step 4: Data Layer**
  - Create `src/data/projects.ts` outlining the 5 selected projects in strict JSON format based on the narratives above.
- [ ] **Step 5: Component Architecture**
  - Build `<Hero />` with video background.
  - Build `<ProjectCard />` supporting asymmetric layouts and intersection observers for scroll animations.
  - Build `<Footer />` with SVG wave motif.
- [ ] **Step 6: Assembly & Animation**
  - Wire Framer Motion page transitions and scroll-linked animations in the main `page.tsx`.
- [ ] **Step 7: Polish & Review**
  - Ensure Lighthouse scores > 95. Verify mobile responsiveness.

---

## 7. MCP + Tooling Recommendations

To successfully execute this plan via an autonomous agent, ensure the following tools are available:

1. **jcodemunch-mcp:** Critical for `search_symbols` and `get_file_outline` to navigate Next.js projects efficiently.
2. **File Reading:** Rely on scoped byte-level reading (e.g., specific line ranges) when analyzing complex UI files to save context tokens.
3. **Skill Sets (Activate via CLI):**
   - `frontend-design`: To execute the Tailwind grid layouts and ensure architectural fidelity.
   - `remotion-best-practices`: To correctly compile the Next.js and Remotion configuration without bundle conflicts.
   - `web-design-guidelines`: To adhere strictly to the "premium, modern, bold" brand aesthetics requested.