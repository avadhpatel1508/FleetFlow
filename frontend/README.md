# FleetFlow frontend

The React application provides the dashboard, role-based fleet workspace, driver portal, and team messages. Start with the [project README](../README.md#local-development) to configure the API and run both services.

From this directory, use `npm run dev` during development, `npm run lint` for ESLint, and `npm run build` to write the production build to `dist/`. Use `npm run preview` to inspect that build locally.

- [`src/pages/`](src/pages/) contains route-level screens.
- [`src/components/`](src/components/) contains navigation and shared UI.
- [`src/context/`](src/context/) manages authentication and the Socket.IO connection.
- [`src/services/api.js`](src/services/api.js) configures the REST client.
- [`src/fleet-workspace.css`](src/fleet-workspace.css) styles the shared workspace and account screens.
