# Cool Paws · Heat relief for outdoor workers

**DESIGN 264 / Design for Health Equity · Bob the Builders (Maisee Lor, Dylan Sih, Sophia Awuzie)**

A clickable prototype of the digital platform behind our service: trained dog teams (with handlers) carrying ice water and cold towels to construction sites at the end of the workday, and to the homes of high-risk workers who live alone during extreme heat.

The demo has two sides, switched with the toggle in the top bar:

| View | Who it's for | What it shows |
| --- | --- | --- |
| 📱 **Worker app** | Construction workers, roofers, independent contractors | Sign up → profile (trade, age, home, living alone, home-visit consent) → today's jobsite. On heat days: an alert with simple reminders, a "your dog team is coming at 3:30" notification, a home check-in for people who live alone, and a one-tap *I'm OK / I need help*. |
| 🗺️ **County dashboard** | Santa Clara County Public Health | Neutral county map with a pulsing red dot for every enrollee's home. Dense clusters glow brighter and get radar rings, so hotspots read first. Filters (living alone, trailers/RVs, highest risk), hotspot ranking, enrollment breakdown, and an "Issue alert & dispatch crews" control that generates the day's dispatch plan and check-in tracker. |

## Demo script (about 2 minutes)

1. **Worker app** → *Text me a code* → *Continue* → *Fill demo profile* → *Join the crew*.
2. Flip **Simulate extreme heat** in the top bar. Three push notifications arrive: heat alert, dog team to your jobsite, and a home check-in tonight.
3. Scroll down and tap **I need help** (or *I'm OK*).
4. Switch to **County dashboard**. The demo user shows up as a yellow dot, the dispatch plan lists every dog team's stops, and the check-in panel flags the help request.
5. Try the filters (*Living alone*, *Highest risk*) and uncheck **Individual homes** to show the privacy-preserving planning view.

**Reset demo** clears the demo user. Deep links: `#worker` and `#county`.

## Notes

- **All enrollee data is simulated** (`src/data/seed.js`). Clusters sit roughly where the county's mobile-home parks, RV dwellers and lower-income outdoor-worker neighborhoods are, so the map tells a believable story. No real people or addresses are used.
- The service name lives in `src/config.js` (`SERVICE_NAME`). Change it there to rename it everywhere.
- "Highest risk" = lives alone **and** (mobile home/trailer, RV, or age 55+).
- State is kept in the browser's localStorage. Nothing is sent anywhere.
- Basemap: free [OpenFreeMap](https://openfreemap.org) vector tiles (no API key), recolored in `src/map/style.js` to read like Google Maps. © OpenMapTiles © OpenStreetMap contributors. County outline: US Census 1:500k cartographic boundary (2018).

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. Enable it once under **Settings → Pages → Source: GitHub Actions**.
