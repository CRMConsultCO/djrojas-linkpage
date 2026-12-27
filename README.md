# djrojas-linkpage

Concept link page preview for Andy De Rojas (@djrojas36), by COCO Systems.

- **Change the content:** `config.js`. Leave `coverPrice`, `lastEntry`, or `wayHome` blank to hide it.
- **After changing the event:** run `node tools/make-ics.mjs` to refresh the iPhone calendar file, `event.ics`. If you forget, the page builds a correct one itself.
- **When the page gets its final address:** search for `FINAL ADDRESS`. There is one spot in `index.html`, and one in `config.js`.
- **To go live:** set `"preview": false` in `config.js`, and remove the `noindex` line in `index.html`.
- **Fonts:** stored in `fonts/`, under the open licenses in `fonts/LICENSES.txt`.
