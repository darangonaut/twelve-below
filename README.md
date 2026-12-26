# Twelve Below

A base-building strategy game about a polar station. In March 1958, an expedition of eleven people vanished here.
Find them, learn what happened under the ice, and bring home as many as you can. Someone in your own crew is
trying to stop you. One game takes 20 to 30 minutes and runs in the browser, on a computer or a phone,
in English, Czech and Slovak.

TypeScript · React · Vite · Three.js · Vitest · Playwright

**Play online:** https://darangonaut.github.io/twelve-below/

![Polar station in summer](docs/screenshots/station.png)

| Winter with no fuel                                                   | Under the ice                                          |
| --------------------------------------------------------------------- | ------------------------------------------------------ |
| ![Station in winter, generators stopped](docs/screenshots/winter.png) | ![Tunnels under the ice](docs/screenshots/descent.png) |

## How to play

- **Search.** The radio mast picks up a signal, a vehicle brings back the find and the laboratory works out what it is. Then you drill, and go down into the tunnels.
- **Build.** Click a building at the bottom, then click the map. Every finished building can be upgraded in one of two ways.
- **Keep warm.** In winter the helicopter doesn't fly and heating takes more power. If warmth drops to zero, you have to abandon the station.
- **Decide.** Time stops while you decide. Who you believe and who you help changes who comes back.

Drag to move the map, zoom with the wheel or two fingers, rotate with the right button, space to pause, Esc to cancel
building. The game saves itself in your browser.

## Development

```sh
npm install
npm run dev            # http://localhost:5173
npm run build          # static files in dist/, no backend
npm test               # game rules and translations
npm run test:e2e       # the game in a browser (macOS with a GPU)
npm run balance        # how often the bots win
npm run deploy:pages   # publish to GitHub Pages (gh-pages branch)
```

Code comments and commits are in Slovak. Texts are written in Slovak in `src/ui/texts.ts` and translated in
`src/ui/translations.json`. What's new: [English](CHANGELOG.en.md), [Czech](CHANGELOG.cs.md), [Slovak](CHANGELOG.md).
