# Called It

Live cricket and football scores with a prediction game for friends. "Called It" is a working name.

## Put it online

1. Get two free keys: [CricketData.org](https://cricketdata.org) and [API-Sports](https://dashboard.api-football.com/register).
2. In Render, choose **New > Blueprint** and select this repo. Render reads `render.yaml` and asks for the two keys.
3. Open the site, then `/api/status`. For each sport check that `error` is `null` and that `live` and `upcoming` match today's real fixtures.

If football shows `"error": "plan"`, the free API-Football plan refuses current matches. Get a [football-data.org](https://www.football-data.org) key, set it as `FOOTBALL_DATA_KEY` and remove `API_SPORTS_KEY`. Its free scores are delayed, and the app says so.

## Rules

- Correct result 3 points, exact score or margin 5 more, every third correct pick in a row 2 more.
- Football counts the score after 90 minutes. Cricket ties without a Super Over winner, abandoned matches and no-results are void.
- Picks lock at the scheduled start, checked on the server.
- The app's guess appears once it has stored three results for both teams, so it is missing at first.
- Daily team: 5 points with one clue, down to 1 with five. The 39 puzzles repeat after 39 days.

## How it stays inside the free quota

The server fetches once for everyone. It spreads the remaining calls over up to four hours of live play, slows down as they run out, and polls every 45 minutes when nobody is watching.

## Known limits

- Free Render services sleep after 15 minutes without visitors and take about a minute to wake. Scores and points catch up on waking.
- Free Render Postgres expires after 30 days. Upgrade it, or point `DATABASE_URL` at another Postgres, before then or all points are lost.
- Football scorers and red cards need API-Football. football-data.org does not supply them here.
- Check each source's terms before sharing the site beyond friends.

## Develop

`npm install`, then `DATABASE_URL=postgres://… npm start`. Tests erase the database they use: `DATABASE_URL=postgres://…/scratch npm test`.

To add a sport, write an adapter like `src/sources/cricket.js` and add it to `sources` in `src/poller.js`.
