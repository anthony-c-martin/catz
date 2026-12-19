# catz

[Play catz](https://anthony-c-martin.github.io/catz/) — eleven touch-first cat games.
Tap, hold or drag to fill the paw meter. Tap games respond on first contact,
even a little outside the target. Drag games count the release, so there's
no need to lift a finger quickly. After ten actions, the game switches
automatically. Tilt controls are optional. Open the site once online to cache it
for offline play. Tap **Install catz** on mobile. On iPhone or iPad,
use Safari's Share menu → Add to Home Screen → Add. If the browser doesn't
offer native installation, the button shows manual steps.

Tap a cat to start audio. On iPhone, catz requests media playback mode so
sound can play in Silent Mode. If your browser doesn't support that mode,
turn off Silent Mode and check the media volume.

Hold anywhere in Cat Washing Machine to speed up the spin, then release
to fling the cats. Tap anywhere in Cat Flush to send them down the whirlpool
and back out. In Rainbow Cats, drag the giant fish toward a cat, tap a cat
to feed it, or tap the fish to take turns. Watch for wobbly singing cats, surprise fart launches and
Casper's increasingly silly disguises.

## Development

Use Node.js 24 and npm. Run `npm ci` and `npm run dev`, then open the local
`/catz/` URL printed by Vite.

```sh
npx playwright install --only-shell chromium
npm run build
npm test
```

The build type-checks the app, tests and configuration, then writes the site
and generated service worker to `dist/`. Playwright starts its own production
preview. Use `npm run preview` to try the same build manually.

GitHub Actions builds and tests pull requests. Passing builds on `main`
deploy to GitHub Pages using the GitHub Actions publishing source.

[Photo and audio credits](public/credits.txt)
