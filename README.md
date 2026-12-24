# Future Founders — The Ascent

Standalone static Astro site for the student entrepreneurship summit. Original branding supplied by Funology; no backend, accounts, external font calls or tracking. The preparation tools store notes on the visitor’s device only.

## Run locally

Requires Node.js 22+ and npm.

```bash
npm ci
npm run dev
```

## Production

```bash
npm run build
npm run check
npm run preview
```

The build output is `dist/`. Deploy it to any static host; Vercel and Netlify configuration included. For a custom domain, set `canonical` in `src/config/event.ts`, build, then configure DNS/hosting separately. Deployment in Sites starts owner-private; change audience only when the organizers agree.

## Edit event details

`src/config/event.ts` is the event data source. Change the date labels, ISO start date (IST offset), registration deadline (IST offset), form and WhatsApp URLs there. The countdown uses the ISO date, not the displayed date. Update `keynoteTimeConfirmed` only when the 3:30 PM time has been confirmed. Set `founderName` when the organizer authorizes a reveal. No event end time is assumed; the calendar uses a start-only event.

The default closing timestamp is 6 January 2027, 23:59:59 IST, an assumption requiring confirmation. Proposed canonical: futurefounders.funology.club; not provisioned yet. If dates/brand change, regenerate the social sharing image at `public/assets/og-image.webp` to match. The QR fallback is regenerated automatically from the registration config at build, and the live site generates it locally with QRCode.

## Project structure

- `src/config/event.ts` — event data, FAQs, rewards, example briefs
- `src/pages/` — static routes, sitemap, robots, calendar, manifest, 404
- `src/layouts/` and `src/sections/` — semantic server-rendered section components
- `src/styles/` — design tokens, responsive layout, reduced motion, print
- `src/motion/` — GSAP/ScrollTrigger, Lenis, cursor, effects, adaptive canvas
- `src/interactions/` — countdown, tools, local storage, share, dynamic QR
- `public/assets/` — official logos, optimized WebP imagery, local font subsets and licenses, icons and social card
- `tests/check.mjs` — static and countdown regression checks

## Assets

All four original JPEGs are preserved in `public/assets/logos/originals`. Transparent WebP logos in `optimised/` are white-unmatted, margin-cropped and downscaled, maintaining original lettering and proportions. Dark backgrounds use ivory plates; no logos redrawn. Arrow icon is cropped from the supplied source mark. The transient line motif is an approximation, not a replacement for the actual logo.

Generated artwork (ImageGen, built-in): `hero.webp` (orange-gold ascending metal ribbon on navy stage), `stage.webp` (empty cognac chair on dark stage under spotlight), `bowl.webp` (glass fish bowl with thermocol balls). These are decorative/editorial illustrations, not photos of the real event. The event guest remains visually anonymous. Social image uses the actual provided logo and brand colors.

## Privacy & accessibility

Notes and checklist are browser-local, with try/catch storage fallback. Analytics hook is off by default, no telemetry endpoint, no remote font requests. CTA links go directly to the supplied Google Form and WhatsApp destinations. Reduced motion removes intro, Lenis, particles and pointer effects. Native details, form labels, focus ring, semantic landmarks, skip link and accessible status announcements. Desktop motion is selectively loaded; still-readable HTML exists before JavaScript.

Use this source only with the provided event assets and approved facts. Before a public launch, confirm the deadline timestamp, canonical domain and external registration access, and test on physical phones.

## Multi-page release
The three events, toolkit and registration use dedicated Astro routes. The page list, sharing messages, poster mapping and closing behaviour are in src/config/event.ts. The six social images are public/assets/social-0.jpg through social-5.jpg. Update these when event details change. Existing saved entries remain browser-local on the same origin.
