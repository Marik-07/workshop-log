# Workshop Log

Hands-on project from the Hard Skills Workshops (10–11 December).
A small single-page frontend plus a dependency-free REST API that stores entries about what was done in each workshop.

- **Frontend:** plain HTML, CSS and JavaScript — no build step, no framework.
- **Backend:** Node.js `node:http` only — no npm dependencies.
- **Deployment:** the backend also serves the frontend, so one deployed service covers both.

## Run it locally

Requires Node.js 18 or newer.

```bash
git clone https://github.com/Marik-07/workshop-log.git
cd workshop-log
cp backend/data.sample.json backend/data.json
npm start
```

Then open http://localhost:3000 — the badge under the title should read `connected to api`.

The frontend also works on its own: open `frontend/index.html` in a browser and it falls back to storing entries in the browser.

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | service check |
| GET | `/api/entries` | all entries; `?workshop=Frontend` filters |
| POST | `/api/entries` | create an entry |
| DELETE | `/api/entries/:id` | delete an entry |

Check it from the terminal:

```bash
curl http://localhost:3000/api/health

curl -X POST http://localhost:3000/api/entries \
  -H 'Content-Type: application/json' \
  -d '{"workshop":"Backend","title":"Wrote the entries endpoint","tags":["node.js","rest"],"status":"done"}'

curl "http://localhost:3000/api/entries?workshop=Backend"
```

Invalid input is rejected with `400` and a list of errors:

```bash
curl -X POST http://localhost:3000/api/entries \
  -H 'Content-Type: application/json' -d '{"workshop":"","title":""}'
# {"errors":["workshop is required","title is required"]}
```

## Deploy

The project needs no build step, so any host that runs Node works.

1. Push the repository to GitHub.
2. On [render.com](https://render.com) choose **New → Web Service** and connect the repository.
3. Settings: environment **Node**, build command empty, start command `npm start`.
4. Deploy, then open the URL the host gives you. `/api/health` must answer `{"status":"ok"}`.

The port comes from `process.env.PORT`, which is what hosting platforms set.

Note: entries are written to `backend/data.json`. On a host with a temporary filesystem the file resets on redeploy — that is expected for this project; a database would be the next step.

## Project structure

```
frontend/   index.html, styles.css, app.js
backend/    server.js, data.sample.json
package.json
```
