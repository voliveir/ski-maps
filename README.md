# My ski trail maps

Trail maps with open and closed status for 75 Epic, Indy, Ikon, Ski3 and independent mountains. 71 of them also show what is open; the rest have a map only.

## Put it online with automatic updates (about 5 minutes)

1. Create a new **public** GitHub repository with a `main` branch (Pages needs a paid plan for private ones).
2. Upload everything in this folder, including the hidden `.github` folder.
3. In the repository, open **Settings > Pages** and set **Source** to **GitHub Actions**.
4. Open **Actions > Update ski maps > Run workflow**.

When the run finishes, its page shows your site's address. It then updates every 2 hours, 6 AM to 6 PM Eastern.

## Run it on your computer

Needs Node 22 or newer.

    npm install
    npm run update     # fetch today's status
    npm start          # open the address it prints

## Mountains that update twice a day

Smugglers' Notch, Belleayre, Gore, Whiteface and Blue Knob turn away GitHub's servers (`HTTP 403`), though their robots.txt allows automated visits. Middlebury, Dartmouth, Titus and Pats Peak fill in their lists with a script, so they only work in a browser. All nine are read twice a day in a normal browser instead, before the lifts open and after they close:

1. Open each report page and run `scripts/browser-read.js` in it:
   - https://www.smuggs.com/conditions/winter-report/
   - https://whiteface.com/mountain/conditions/
   - https://goremountain.com/the-mountain/conditions/
   - https://www.belleayre.com/mountain/conditions/
   - https://blueknob.com/trail-map-conditions/
   - https://www.patspeak.com/the-mountain/mountain-info/snow-report/
   - https://ski-middlebury.app.alpinemedia.com/embed/lifts-trails/conditions?resort=middlebury-snowbowl (the list inside https://middleburysnowbowl.com/conditions/)
   - https://dartmouth-skiway.app.alpinemedia.com/embed/lifts-trails/conditions (the list inside https://dartmouthskiway.com/mountain-2/)
   - https://www-titusmountain-com.filesusr.com/html/7205d4_700a841aebd9be1a13dc582a5b33dfe6.html (the report inside https://www.titusmountain.com/conditions; if the resort republishes it, this address changes)
2. Save each result to a file and run `node scripts/save-report.mjs <files>`, which writes `reports/<mountain>.json`.
3. Commit and push. The site updates by itself.

Whiteface and Gore also say how many trails and lifts they expect to open. The site shows that count until 4 PM Eastern on the day it is for. The others don't give one in their reports.

If one of these sites ever shows a block or a human check in the browser, leave it alone and use the official report.

## Indy Pass reservations

Berkshire East, Catamount, Greek Peak, Magic, Pats Peak and Smugglers' Notch require a reservation for Indy Pass visits (2026-27, checked December 29, 2026). The mountain list says so, and each mountain's page links to where to reserve. The list is `RESERVE` in `site/index.html`. It does not update by itself, so compare it with https://www.indyskipass.com/blackout-dates-reservations now and then.

## Crowded mountains

When more than 40 trails are open, the full view shows area names instead of trail names. Trail names come in as you zoom, and picking an area fades the rest of the mountain. Areas come from the Epic and Killington reports; mountains without them show fewer names until you zoom.

## Mountains with a map but no live report

4 mountains have a map but no open-trail report: their row says "Map only" and links to the resort (list `W` in `site/index.html`). McIntyre and Mont Édouard only give totals, and Maple Ski Ridge only gives hours and news (December 2026). Blue Mountain (PA) publishes its report as a picture. To add a report, give the mountain an entry in `scripts/resorts.mjs` and a reader in `scripts/readers.mjs` (or an Epic feed key).

To add a new mountain, put its OpenSkiMap area in `scripts/build-maps.py`, add it to the workflow **Actions > Build maps**, and list it in `R`, `W` and `AT` in `site/index.html`.

## Shortest drives

The mountain list asks for a ZIP code and sorts by drive time, with Colorado in its own group. The ZIP code is saved only in the visitor's browser and looked up in `site/zips.txt`. The browser then sends the ZIP's center point (never an address) to the public OpenStreetMap routing service at routing.openstreetmap.de, with router.project-osrm.org as a backup, and saves the answer. Times don't include traffic. If neither service answers, the list uses straight-line miles.

You can also paste your own times from a spreadsheet (name first, then a time like "2 hr 20 min"). They replace the estimates, sort mountains into day trips (up to 2 hr 30 min), weekend trips (up to 6 hr) and longer ones, and never leave the browser.

Don't put a home address in this repository or a list of drive times, because it is public. ZIP positions come from the [zipcodes](https://github.com/davglass/zipcodes) package, Copyright (c) 2007 Dav Glass, BSD license.

## Groomed trails

On the map a solid line is groomed and a hollow line is open but not groomed; the list uses solid and hollow symbols. Dashes mean partly open. If a report lists no groomed trails at all, nothing is marked as not groomed.

## Trails and lifts added and removed

Each update compares a mountain's open trails and lifts with its previous report day and saves both lists under `days` in `site/status.json` (`scripts/changes.mjs`). A mountain that marks everything closed overnight is not counted as removing trails.

## When a mountain stops updating

The page keeps the last good report and shows its date. The log lists the mountain as `FAIL`. Usually the resort changed its web page, and the fix is in that resort's entry in `scripts/readers.mjs`.

- `npm test` checks the readers against sample pages.
- `npm run check okemo` lists trail names that don't line up between the report and the map. Fix pairs in `ALIAS` in `site/match.js`.

## Where things come from

- **Trail and lift lines:** OpenStreetMap contributors (ODbL), through OpenSkiMap and openskistats. Keep the credit on the page.
- **Epic status:** the community feed github.com/jacobschulman/ski-run-scraper. Stoneham and Mont-Sainte-Anne come from their own sites.
- **Indy, Ikon, Ski3 and independent status:** each resort's own report page. Check their terms before sharing the site widely.
- **3D terrain:** built from the elevations along each trail and lift, so it is approximate away from the trails. Heights are stretched to make the slopes easier to see.
- **Trail difficulty:** from the resort for Epic and Killington, from OpenStreetMap for the others, so a color can differ from the resort's own map.

`scripts/build-maps.py` is the script that builds the 3D terrain. You only need it to rebuild the maps. The viewer itself is `site/view3d.js`.

This is not an official map. Don't use it for safety decisions or off-trail travel.
