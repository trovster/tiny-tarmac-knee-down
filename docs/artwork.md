# Tiny Tarmac: Knee Down artwork

The tagline is **Lean on me.** and the brand background is brown, `#4a2616` (the page, splash, theme colour and icons). All the Two Wheels games share that brown, and the chequered flag is the Flat Out games'. Knee Down's own colour is coral, `#ff9b8a`.

```sh
npm run artwork      # needs Chrome or Playwright's headless Chromium (CHROME_BIN to point elsewhere), and Pillow for the launch images
```

- **Logo:** `public/assets/ui/logo.webp`, drawn from `src/ui/logo.ts`. Tiny Tarmac's road-sign slabs, with the icon's motorbike where the truck usually is, the chequered flag beside it, and a plate with the game's name in its own colour. The slabs, the flag, the plate and the tagline are in exactly the same place on every racing game. The splash in `index.html` shows it with a loading bar under it; if the shape changes, update its `aspect-ratio`.
- **App icons:** `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png` and `icon-512.png` in `public/assets/ui/`. A coral motorbike from the side, its rider tucked in, facing right like every other game's, on a red and white kerb, with the flag, square and full-bleed, because iOS and Android round the corners themselves.
- **Artwork:** `brand/artwork.webp` (2400 × 1200), without the logo, for the game's page, whose logo covers the left of it. The real game: the last corner of Seagull Point, beside the beach, with the bikes posed.
- **Social card:** `public/assets/img/og-image.jpg` (1200 × 630). The same corner, with the logo beside it.
- **iOS launch images:** `scripts/startup-images.py`. Not committed: the deploy workflow makes them before the build.

The script starts its own dev server. The corner, the bikes and the camera for each picture are in step 3 of `scripts/artwork.mjs`.
