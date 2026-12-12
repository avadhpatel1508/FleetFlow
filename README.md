# FleetFlow

FleetFlow is a web workspace for managing vehicles, drivers, and trips. It brings dispatch, maintenance, fuel expenses, safety incidents, reporting, and team messaging into one application.

[Local development](#local-development) · [Accounts and access](#accounts-and-access) · [Demo data](#optional-demo-data) · [API reference](#api-reference) · [Build and verification](#build-and-verification) · [Deployment](#deployment)

## What you can do

| Area | Workflow |
| --- | --- |
| Dashboard | Review fleet utilization, pending cargo, maintenance alerts, recent activity, and trip volume over the last seven days. |
| Vehicles and dispatch | Register vehicles, review availability and capacity, and assign vehicles and qualified drivers to trips. |
| Driver portal | See assigned trips, submit the final odometer reading, and download trip history as CSV or PDF. |
| Maintenance and fuel | Log service and fuel expenses against individual vehicles. |
| Driver registry and safety | Review certifications, license expiry, safety scores, and trip history. Log incidents and track their effect on driver safety scores. |
| Analytics | Compare vehicle return on investment and fuel efficiency. Export financial reports as CSV or PDF. |
| Messages | Exchange direct messages and view unread counts. Socket.IO delivers new messages to the recipient’s connected tabs. |

## Local development

### Prerequisites

- Node.js 20.19+ in the 20.x release line, or Node.js 22.12+.
- npm.
- A running MongoDB instance or a MongoDB Atlas connection.

### 1. Install dependencies

Run these commands from the repository root.

```sh
npm --prefix backend ci
npm --prefix frontend ci
```

### 2. Configure the backend

Create `backend/.env`. Replace the placeholder values before starting the server. You can generate a JWT secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`.

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/fleetflow_dev
JWT_SECRET=replace_with_a_generated_secret
PORT=5000
JWT_EXPIRE=30d
NODE_ENV=development

# Set this only if you want to enable staff registration.
# STAFF_SIGNUP_CODE=replace_with_a_private_code
```

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string with the database name. The server connects before it starts listening. |
| `JWT_SECRET` | Required for issuing and verifying session tokens. |
| `PORT` | HTTP and Socket.IO port. Defaults to `5000`. |
| `JWT_EXPIRE` | Token lifetime. Defaults to `30d`. Use a duration with a unit, such as `12h`. |
| `NODE_ENV` | Environment label printed at startup. The log defaults to `development`. |
| `STAFF_SIGNUP_CODE` | Optional backend-only code for creating staff accounts. Existing staff can sign in without it. |

### 3. Configure the frontend

Create `frontend/.env.local` for local development.

```dotenv
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

The REST URL includes `/api`. The Socket.IO URL is the backend origin. Set both values for local work because the frontend otherwise uses a hosted backend. Restart Vite after changing these values. Vite exposes `VITE_` values to the browser, so keep secrets in `backend/.env`.

### 4. Start the application

Open two terminals from the repository root.

| Terminal | Command | Address |
| --- | --- | --- |
| Backend | `npm --prefix backend run dev` | [http://localhost:5000](http://localhost:5000) |
| Frontend | `npm --prefix frontend run dev` | [http://localhost:5173](http://localhost:5173) |

Open the frontend and select **Create an account** to register as a driver. The form asks for a license expiry date and vehicle certifications. Staff roles offered by the form require the configured staff registration code. For a Fleet Manager demo account, use the optional seed described below.

To confirm the API is running, open its root URL. It returns `FleetFlow API is running` after MongoDB connects. If the frontend opens on a different port, use the URL printed by Vite.

## Accounts and access

The table lists the workspace pages available to each role. The API applies its own permissions to individual actions, including some operations that are not exposed as buttons in the browser.

| Role | Workspace pages |
| --- | --- |
| Fleet Manager | Dashboard, Vehicles, Dispatch, Maintenance, Fuel & expenses, Drivers, Incidents, Analytics, Messages |
| Dispatcher | Dashboard, Vehicles, Dispatch, Messages |
| Safety Officer | Dashboard, Drivers, Incidents, Messages |
| Financial Analyst | Dashboard, Fuel & expenses, Analytics, Messages |
| Driver | My trips, Messages |

Drivers can read and complete their own assigned trips. Creating a driver record in the registry and registering a driver account are separate workflows. Driver signup links the new account to a driver profile for the portal.

Trips start as drafts or are dispatched directly. Dispatch checks vehicle availability, capacity, driver duty status, license expiry, and vehicle certification. Dispatch reserves the vehicle and driver. Completing or cancelling a dispatched trip releases them. Completion requires an end odometer reading and calculates trip revenue from distance and cargo weight.

## Optional demo data

**Use a disposable database.** The seed script deletes all users, vehicles, and drivers in the database specified by `MONGO_URI` before inserting demo records. Other collections are left in place, so rerunning the script on a database with existing trips or logs can leave those records pointing to deleted entries.

```sh
npm --prefix backend run seed
```

The script creates a Fleet Manager account and sample vehicles and drivers.

| Field | Demo value |
| --- | --- |
| Email | `admin@fleetflow.com` |
| Password | `password123` |
| Role | Fleet Manager |

The sample driver records have fixed license expiry dates. For a dispatch walkthrough, use a driver account with a valid license or update a sample driver's expiry through the API.

## API reference

JSON endpoints are mounted under `/api`. Login and registration are public. Other routes require `Authorization: Bearer <token>`, with the token returned by login or registration. Socket.IO uses the same token in the connection's `auth.token` field.

| Resource | Endpoints |
| --- | --- |
| Authentication | `POST /api/auth/login`, `POST /api/auth/register` |
| Vehicles | `GET` and `POST /api/vehicles`, `GET`, `PUT`, and `DELETE /api/vehicles/:id` |
| Drivers | `GET` and `POST /api/drivers`, `GET`, `PUT`, and `DELETE /api/drivers/:id` |
| Trips | `GET` and `POST /api/trips`, `GET`, `PUT`, and `DELETE /api/trips/:id` |
| Maintenance | `GET` and `POST /api/maintenance`, `PUT` and `DELETE /api/maintenance/:id` |
| Fuel | `GET` and `POST /api/fuel`, `PUT` and `DELETE /api/fuel/:id` |
| Incidents | `GET` and `POST /api/incidents`, `DELETE /api/incidents/:id` |
| Analytics | `GET /api/analytics/kpi`, `GET /api/analytics/activity`, `GET /api/analytics/metrics` |
| Messages | `GET /api/messages/users`, `GET /api/messages/unread`, `GET /api/messages/:userId`, `POST /api/messages` |

Trip lists support `status`, `driverId`, `since` (an ISO date), and `limit` (a positive integer). For driver sessions the assigned driver profile determines which trips are returned. For request fields and role checks, see the [API routes](backend/routes/) and [controllers](backend/controllers/).

## Build and verification

Run these commands from the repository root.

| Command | What it does |
| --- | --- |
| `npm --prefix frontend run lint` | Checks the frontend with ESLint. |
| `npm --prefix frontend run build` | Builds the production frontend into `frontend/dist/`. |
| `npm --prefix frontend run preview` | Serves the production build for local inspection. |
| `npm --prefix backend start` | Runs the API with Node.js. |

For a local smoke check, confirm the API root responds, then sign in with a test account. Verify that the expected workspace pages load. With a Fleet Manager and a driver account, check that a dispatched trip appears under **My trips**, complete it with a valid final odometer reading, and send a message between the accounts.

The backend package has no `npm test` script. Its stand-alone registration scripts are manual smoke requests and can create accounts on their configured targets. Check their target before running them.

## Deployment

- Serve `frontend/dist/` from a static host with a fallback to `index.html` for browser routes such as `/dispatch` and `/driver-portal`.
- Set `VITE_API_URL` and `VITE_SOCKET_URL` before building. Use the deployed backend URL for both and append `/api` only to the REST URL.
- Run the backend with `npm start` and supply its MongoDB connection and secrets through the hosting environment. Any reverse proxy in front of the API needs to pass through Socket.IO traffic.
- The current server allows all origins for HTTP and Socket.IO. Configure the origin allowlist in [`backend/server.js`](backend/server.js) for a restricted deployment.

## Repository layout

| Path | Contents |
| --- | --- |
| [`frontend/src/pages/`](frontend/src/pages/) | Dashboard, operational pages, driver portal, authentication, and messages. |
| [`frontend/src/components/`](frontend/src/components/) | Shared navigation, workspace headers, and UI components. |
| [`frontend/src/context/`](frontend/src/context/) | Browser session and Socket.IO connection state. |
| [`backend/routes/`](backend/routes/) | Express endpoints and role checks. |
| [`backend/controllers/`](backend/controllers/) | Request handling and fleet workflows. |
| [`backend/models/`](backend/models/) | MongoDB schemas defined with Mongoose. |
| [`backend/services/`](backend/services/) | Trip status transitions and audit logging. |

The frontend uses React 19, Vite, Tailwind CSS, React Router, TanStack Query, and Recharts. The backend uses Node.js, Express, Mongoose, MongoDB, JWT, bcrypt, and Socket.IO.
