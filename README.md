# Verdant

A plant care app for growing things together. Take a photo and Verdant tells you what the plant is, how to look after it, and what conditions it needs where you live. Point the camera at a patch of ground and it tells you whether that spot will work. Then it keeps track of every plant in your garden and reminds you (and everyone you share the garden with) when to water, feed, prune and harvest, moving reminders when rain or a heatwave is on the way.

## Features

- **Identify from a photo.** Up to three photos of one plant (whole plant, leaf, flower). Claude vision identifies the species with a confidence score, lists lookalikes and how to tell them apart, and writes a full care profile: water, light, temperature range, humidity, soil and pH, feeding, pruning, propagation, common problems, toxicity and seasonal tips for your location. If a Pl@ntNet key is set, its candidates are given to the model as a second opinion.
- **Check a planting spot.** Photograph the place you want to plant. Verdant estimates light from shadows and surroundings, judges soil and drainage, weighs your climate and the 7-day forecast, and gives a 0–100 score, the factors behind it, fixes, plants that would thrive there and step-by-step planting instructions.
- **Health checks.** Photograph a leaf to spot pests, disease, or watering and light problems, compared with the plant's journal.
- **Your garden, shared.** Gardens have members. Share an invite code or link and everyone sees the same plants, gets the reminders and can tick off care. The activity feed shows who did what.
- **Categories.** Vegetables, fruits, herbs, flowers, houseplants, succulents and cacti, trees and shrubs, grasses, other. Filter and search the plant list.
- **Weather, soil and location.** Local forecast from Open-Meteo. Soil texture and pH from ISRIC SoilGrids for the garden's location (or set it by hand). Care tiles show whether this week's temperatures and your soil suit each plant.
- **Weather-aware reminders.** Rain on the way moves outdoor watering to tomorrow. A hot day moves it earlier. Frost, heat, heavy-rain, wind, strong-UV and dry-spell warnings name the plants at risk.
- **Real notifications.** Web Push (VAPID) to phones and desktops, from the server, so reminders arrive with the app closed. Also an in-app inbox, optional email, and quiet hours with a morning summary.
- **Fern, the garden assistant.** A streaming chat that can look up your plants, schedule, journal, weather and progress, log care ("I watered the tomatoes"), add reminders, change schedules, search the web for fresh information, and look at photos.
- **Progress, day by day.** A Progress page for the last 7, 30 or 90 days or a year: a daily care heatmap, care per day, what you did and who helped, garden health over time (from a daily snapshot), each plant's health-check scores, harvests, streaks and milestones, with a table view of every number. A recap notification arrives every Sunday evening. Each plant also keeps a journal with progress photos.
- **Harvest tracker.** Log what you pick in grams, kilos, items or bunches, from the plant page, a harvest reminder or by telling Fern ("I picked 500 g of tomatoes"). Totals per plant and per garden, and Fern answers "how much have I harvested this month?".
- **Sowing calendar.** What to sow, plant out or start in trays each month, worked out from three years of your location's real weather (Open-Meteo) and each crop's temperature range and time to harvest. Shows harvest months, a climate and rainfall summary, and adds a crop to your garden in one tap. Home shows what to sow this month; Fern answers "what can I sow in March?".
- **Friendly UI.** Mobile-first PWA (installable), bottom navigation with a quick-add button, light and dark themes, small animations, reduced-motion support.

## Free mode (no Claude key)

Verdant runs fully without a Claude API key. Each feature has a built-in version:

| Feature | Without Claude |
|---|---|
| Identify | [Pl@ntNet](https://my.plantnet.org) (free key, 500 IDs a day) first; if there is no key, the quota is used up or it is down, an offline model runs on the server: [FloraSense](https://huggingface.co/onnx-community/FloraSense-ONNX) (about 10,000 species, MIT licence, int8 ONNX, ~316 MB downloaded once into `DATA_DIR/models`). Care guides come from the built-in care library (`careLibrary.js`), Wikipedia and the local forecast. |
| Spot check | The grower answers three quick questions (sun hours, where it grows, drainage). Verdant scores the spot against the plant's needs using those answers, a rough brightness reading of the photo, the area's soil (SoilGrids) and the 7-day forecast, and ranks library plants that suit it. |
| Health check | The grower ticks symptoms and says how wet the soil is. Verdant weighs that against the plant's needs, its watering and feeding log, recent weather and a rough colour reading of the photo, and gives likely causes and steps. |
| Fern | A built-in helper that answers from the garden's data and the care library: what's due, progress, weather, care guides, what to plant now, problems, logging care, reminders, schedule changes, and plant ID from a photo. |

Set `LOCAL_PLANT_MODEL=off` to skip the offline model. Adding `ANTHROPIC_API_KEY` switches every feature to Claude.

## Stack

| Part | Tech |
|---|---|
| Web app | React 18, Vite, React Router, lucide icons, plain CSS design system, service worker (PWA + push) |
| API | Node 22, Express, built-in `node:sqlite` |
| AI | Claude (`claude-opus-5-5`) through the Anthropic SDK: vision, structured outputs, tool use, streaming, web search |
| Data services | Open-Meteo (forecast, place search), ISRIC SoilGrids (soil), OpenStreetMap Nominatim (place name from GPS), optional Pl@ntNet |
| Notifications | `web-push` (VAPID), optional SMTP via `nodemailer` |

## Run it locally

Needs Node 22.13 or newer.

```bash
npm run install:all
cp .env.example .env        # optional: PLANTNET_API_KEY (free) or ANTHROPIC_API_KEY
npm run dev:server          # API on http://localhost:8080
npm run dev:web             # app on http://localhost:5173 (proxies /api)
```

Or build once and serve everything from the API: `npm run build && npm start`, then open http://localhost:8080.

Everything works without an API key (see Free mode). The first start downloads the offline plant model in the background. Session secrets and VAPID keys are generated on first start and stored in the database, unless you set them in `.env`.

Push notifications need HTTPS (localhost counts as secure for testing in Chrome and Edge). On iPhone and iPad, push works once the app is added to the home screen (iOS 16.4+).

## Tests

```bash
npm test
```

Covers the soil texture classifier, timezone handling for reminders, the default care schedule, weather warnings and quiet hours.

## How the AI is used

- Identification, spot checks, health checks and profiles for plants added by name use Claude with JSON-schema structured outputs, so the app always gets the fields it expects. They run at `high` effort because accuracy matters more than speed.
- Fern runs a tool-use loop on the server. Tools read and update only the current garden, and inputs are validated before they run. Replies stream to the browser over Server-Sent Events.
- Requests opt into server-side refusal fallbacks (`fallbacks: "default"`).
- Each account is limited to `AI_CALLS_PER_HOUR` AI requests (default 40).

## Project layout

```
server/src/
  index.js       app, notifications and push routes, static hosting
  auth.js        accounts and sessions (scrypt + JWT cookie)
  gardens.js     gardens, members, invites, weather, progress
  plants.js      plants, care tasks, journal
  ai.js          Claude calls: identify, spot check, health check
  freeId.js      free identification: Pl@ntNet, offline model, care library, Wikipedia
  localModel.js  offline plant recognition (Transformers.js + ONNX)
  careLibrary.js care data for common plants
  freeSite.js    no-key spot check
  freeHealth.js  no-key health check
  freeFern.js    built-in Fern
  photoStats.js  rough photo brightness and colour readings
  aiRoutes.js    photo uploads and AI routes
  chat.js        Fern: streaming chat with garden tools
  progress.js    Daily garden snapshots, history for the Progress page, weekly recap
  sowing.js      Sowing calendar from local climate normals
  scheduler.js   reminders, weather-aware rescheduling, alerts
  weather.js     Open-Meteo, SoilGrids, geocoding
  notify.js      inbox, Web Push, email, quiet hours
web/src/
  pages/         Today, Plants, Plant, Identify, Spot check, Chat, Garden, Progress, Sowing calendar, Settings, Inbox
  components/    shared UI, care guide, tasks, add-plant sheet
```

See [DEPLOY.md](DEPLOY.md) to put it online.
