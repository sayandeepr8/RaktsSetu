# Blood Bank & Hospital Finder — Backend

Node.js / Express / MongoDB backend for an AI-powered platform that helps
users locate available blood units and nearby hospitals during emergencies,
with Claude AI as an integrated assistant.

## Tech Stack

- **Runtime:** Node.js + Express
- **Database:** MongoDB + Mongoose (geospatial `2dsphere` indexes for location search)
- **Auth:** JWT + bcrypt password hashing
- **AI:** Claude (via `@anthropic-ai/sdk`) — natural-language search, FAQs, result summarization
- **Security:** helmet, rate limiting, express-validator input validation

## Setup

```bash
cd blood-bank-backend
npm install
cp .env.example .env
# then fill in MONGO_URI, JWT_SECRET, ANTHROPIC_API_KEY in .env

npm run seed   # optional: creates demo hospital, blood bank, and admin user
npm run dev    # starts on http://localhost:5000
```

Requires a running MongoDB instance (local or Atlas).

## Project Structure

```
blood-bank-backend/
├── server.js                  # App entry point
├── config/db.js                # MongoDB connection
├── models/
│   ├── User.js                 # Users: patients / hospital_admin / bloodbank_admin / super_admin
│   ├── Hospital.js             # Hospitals with GeoJSON location
│   ├── BloodBank.js            # Blood banks with GeoJSON location
│   ├── BloodInventory.js       # Units per blood group per facility
│   └── DonationRequest.js      # Emergency blood requests
├── middleware/
│   ├── auth.js                 # JWT verification + role-based guard
│   ├── validate.js             # express-validator error formatter
│   └── errorHandler.js         # Centralized error responses
├── controllers/                # Route handlers (business logic)
├── routes/                     # Express routers
└── utils/
    ├── geoUtils.js              # Haversine distance, geo query helpers
    ├── claudeService.js         # All Claude AI calls live here
    └── seed.js                  # Demo data seeder
```

## API Overview

### Auth — `/api/auth`
| Method | Path        | Access  | Description |
|--------|-------------|---------|-------------|
| POST   | `/register` | Public  | Register as user / hospital_admin / bloodbank_admin |
| POST   | `/login`    | Public  | Login, returns JWT |
| GET    | `/me`       | Private | Get own profile |
| PUT    | `/me`       | Private | Update own profile |

### Hospitals — `/api/hospitals`
| Method | Path   | Access                        | Description |
|--------|--------|-------------------------------|-------------|
| GET    | `/`    | Public                        | List hospitals (filter by city/type) |
| GET    | `/:id` | Public                        | Get hospital details |
| POST   | `/`    | hospital_admin, super_admin   | Register a hospital |
| PUT    | `/:id` | owner admin, super_admin      | Update hospital |
| DELETE | `/:id` | super_admin                   | Deactivate hospital |

### Blood Banks — `/api/bloodbanks`
| Method | Path              | Access                          | Description |
|--------|-------------------|----------------------------------|-------------|
| GET    | `/`               | Public                          | List blood banks |
| GET    | `/:id`            | Public                          | Get blood bank + full inventory |
| POST   | `/`               | bloodbank_admin, super_admin    | Register a blood bank |
| PUT    | `/:id`            | owner admin, super_admin        | Update blood bank |
| PUT    | `/:id/inventory`  | owner admin, super_admin        | Update units for one blood group |

### Search — `/api/search`
| Method | Path        | Access | Description |
|--------|-------------|--------|-------------|
| GET    | `/`         | Public | `?bloodGroup=O+&latitude=..&longitude=..&radiusKm=25&type=hospital|bloodbank` — sorted by availability then distance |
| POST   | `/summary`  | Public | Same search, plus a Claude-generated natural-language summary |

### Claude AI Assistant — `/api/chat`
| Method | Path    | Access | Description |
|--------|---------|--------|-------------|
| POST   | `/`     | Public | Free-form chat. Auto-detects a blood/location search intent, runs a real DB query, and has Claude summarize the *actual* grounded results (never invents facility data). Body: `{ message, history?, latitude?, longitude?, language? }` |
| POST   | `/faq`  | Public | Standalone FAQ answering (donation eligibility, intervals, general emergency steps). Body: `{ question, language? }` |

### Emergency Requests — `/api/requests`
| Method | Path            | Access  | Description |
|--------|-----------------|---------|-------------|
| POST   | `/`             | Private | Create an emergency blood request |
| GET    | `/mine`         | Private | List my requests |
| GET    | `/nearby`       | Public  | Open requests near a location (for donors/facilities) |
| PUT    | `/:id/status`   | Private | Mark fulfilled/cancelled |

## Design Notes

- **Geospatial search** uses MongoDB `2dsphere` indexes with `$nearSphere`, so results are
  radius-bound and pre-sorted by proximity at the DB layer; the app layer then re-ranks by
  availability first (available → low → unavailable), then units, then distance.
- **Claude never fabricates facility data.** All AI-summarized results are generated only from
  JSON pulled from the actual database and passed into the prompt as grounding context — see
  `utils/claudeService.js`.
- **Roles:** `user` (searches/requests blood), `hospital_admin` / `bloodbank_admin` (manage their
  own facility + inventory), `super_admin` (manages everything, verifies registrations).
- **Rate limiting** is applied globally and more tightly on the `/chat` and `/search/summary`
  routes since those call the Anthropic API.

## Next Steps / Extensions

- Add facility verification workflow (document upload + admin approval) before `isVerified: true`.
- Add SMS/email notifications when a donation request matches nearby inventory.
- WebSocket layer for real-time inventory updates on the frontend.
- Swap `parseSearchIntent`'s manual JSON-prompting for Claude's structured tool-use/JSON mode if
  stricter schema guarantees are needed.
