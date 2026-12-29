# Portfolio

A small site with no build step: HTML, CSS and JavaScript modules, plus Three.js from a CDN.

## Run it

Browsers block modules opened straight from disk, so serve the folder:

    python3 -m http.server

Then open http://localhost:8000.

## Change it

- **Words and jobs** are plain HTML in `index.html`. To add a job, copy one `<li>`. `data-place` picks its landmark.
- **Games** are in the top bar but left off the title screen on purpose. To add them there, put `<a href="#games">Games</a>` in the `menu` nav in `index.html`.
- **House Call button:** hidden until the game has its own address. In the Things section of `index.html`, put the link in and uncomment it.
- **Interests, projects, hockey and cricket** are hidden for now. They're in `drafts/`. For interests and projects, paste one into `index.html` and add a menu link to bring it back. Nothing on the site loads that folder.
- **Résumé link:** put `resume.pdf` next to `index.html` and uncomment the link in the contact section.
- **Game difficulty:** `difficulty()` at the top of `src/passing.js`, keeper speed in `src/soccer.js`.
- If you change the rules in `src/passing.js`, run `node tools/fit-passing.mjs` again so the percentages stay right.
- **Pitches:** numbers and explanations are one table at the top of `src/pitch.js`.
- **Colors and type** are at the top of `style.css`, one set per time of day. Sky colors are also in `src/world.js`.
- **The Things section's words** are in `index.html`; the numbers come from `ai.json` and "How it works" is in `src/main.js`.
- **A new landmark:** add a spot to `places` and a function to `build` in `src/island.js`.

## Time and weather

The sky follows the visitor's clock and updates every minute. For weather, `src/sky.js` asks GeoJS for a
rough location from the visitor's IP address, then asks Open-Meteo for the conditions there, with the
coordinates rounded to about 10 km. There are no keys and no location prompt, and the answer stays in the tab for
30 minutes. If either service fails, the weather is clear. Open-Meteo's free service is for non-commercial use.
To remove weather, delete the `lookUp()` line in `src/main.js`.

To preview: press **T** for the next time of day and **W** for the next weather, or click a cloud.
Click the dog and he hops.

## The AI

The training code is its own project, `house-call-ai`. After retraining there, run `node evaluate.js`, then:

- copy `results/portfolio.json` here as `ai.json`
- if you changed `src/policy.js`, copy it to `src/policy.js` here and point its import at `../tv-game/src/game.js`

Once it's on GitHub, uncomment the "See the code" link in the Things section of `index.html`.

## How it's put together

| File | Job |
|---|---|
| `src/main.js` | Scrolling, keyboard, touch, scores |
| `src/world.js` | Camera moves, light and weather |
| `src/sky.js` | Time of day, sunrise, sunset and the weather lookup |
| `src/dog.js` | The German shepherd |
| `src/tv.js` | The TV where the AI plays House Call |
| `src/policy.js` | The AI: what it sees and how it decides |
| `src/keeper.js` | How the soccer keeper learns |
| `tv-game/` | The parts of House Call the TV needs: rules, drawing, teams and font |
| `src/screen.js` | The retro look: low resolution, 15-bit color, ordered dithering |
| `src/island.js` | The island and its landmarks |
| `src/items.js` | Floating objects for the hidden interests and projects |
| `src/passing.js` | Rules of the quarterback game, with no drawing |
| `src/passing-model.js` | The catch probability model, made by `node tools/fit-passing.mjs` |
| `src/football.js` | Draws the quarterback game |
| `src/pitch.js` | Pitch physics, pitcher and strike zone |
| `src/soccer.js` | Free kick game |
| `src/figure.js` | Blocky athletes and their running animation |
| `src/signs.js` | Pixel text and crowds in the 3D world |
| `src/kit.js` | Tiny modelling helper that bakes shapes into one mesh |

## Put it online

It's a static folder, so any static host works. On GitHub Pages: Settings > Pages > Deploy from a branch > main, / (root).
Every change to `main` updates the site.
