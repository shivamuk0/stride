# Stride: athlete tracker

Plain HTML, CSS and JavaScript. No install, no build step.

## Run it
1. Open this folder in VS Code.
2. Install the Live Server extension, right-click index.html, choose Open with Live Server.
3. Press Start, then +10 steps a few times, then Finish. Your activity appears in the list.

## Files
- index.html: page structure
- style.css: design (colors are variables at the top)
- app.js: all logic, split into 7 numbered sections

## Deploy (free)
Option A, Netlify (fastest): go to app.netlify.com/drop and drag this whole folder in. You get an https link.
Option B, GitHub Pages: push the folder to a GitHub repo, then Settings, Pages, Deploy from branch, main, / (root).

GPS and the motion sensor only work over https and on a phone, so test using the deployed link.

## Practice ideas
1. Change the colors in the :root block at the top of style.css.
2. Add a calories stat in app.js (km x weight x 1).
3. Add a total-distance line above the list.
4. Add an Export button that downloads the activities as JSON.
