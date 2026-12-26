# Fly Again

A scroll-driven film about reusable rockets. Built for a laptop and a projector, not for phones.

## Run it

You need [Node.js](https://nodejs.org) 20.19 or newer.

```
npm install
npm start
```

`npm start` builds the film and opens it in your browser. After `npm install` it needs no internet.

## Present it

| Key | What it does |
| --- | --- |
| Scroll | Plays the film forwards or backwards |
| Right, Down, Page Down, Space, Enter | Glide to the next resting point (clickers send these) |
| Left, Up, Page Up, Backspace | Glide to the previous one |
| Home | Back to the start |
| F | Fullscreen |
| D | Show or hide the frame rate |

The film lowers its own quality if the laptop cannot keep up.
To lock it, add `?q=0` (best) to `?q=3` (fastest) to the address.

## Change the words

All text is in `src/content.ts`. The length of each scene is in `src/film.ts`.

## Put it online

In Vercel, import the repository and set **Root Directory** to `fly-again`. Everything else is picked up automatically.

## Credits

- Space Shuttle model: NASA 3D Resources, adapted (insignia removed, side panels and colours repaired, landing gear added). NASA does not endorse this project.
- Earth, Moon and Mars photographs: NASA.
- Every other rocket, ship and tower was modelled for this film from published dimensions and photographs. Names painted on them belong to their makers, who have no part in this project.
- Typeface: Geist, SIL Open Font License.
- Built with Three.js, GSAP and Lenis.
