# LaunchBoard

LaunchBoard is a release-readiness workspace for small product teams. It brings engineering, quality, product, marketing, and operations checklist items into a shared launch board so a team can see what is blocked, who owns it, and what remains before release.

## What it does

- Email/password registration and login with signed, HTTP-only session cookies
- Isolated workspaces with owner, admin, and member roles
- Invite existing users to a workspace and assign tasks to its members
- Drag-and-drop Kanban board with activity history
- Workstream, priority, and due-date tracking
- Search, workstream/priority filtering, sorting, and server-side pagination
- CSV export with spreadsheet-formula escaping
- Optional attachments (PNG, JPEG, PDF, or text; 5 MB maximum) with workspace access checks
- Responsive React UI and centralized API validation/error handling

## Stack and architecture

- MongoDB with Mongoose models for users, workspaces, tasks, and activity
- Express REST API with JWT authentication and workspace membership checks
- React 19 + Vite frontend
- Node.js 22+

```text
client/src/            React application, API client, responsive styles, UI tests
server/src/config/     MongoDB connection
server/src/middleware/ authentication and centralized error handling
server/src/models/     User, Workspace, Task, and Activity schemas
server/src/routes/     Auth, workspace, task, and activity endpoints
server/test/           API tests and MongoDB-backed workflow test
.github/workflows/     Continuous integration
Dockerfile             Production image; Express serves the built React app
docker-compose.yml     Local MongoDB + application services
```

## Run locally

Prerequisites: Node.js 22+, npm, and MongoDB 7 running locally or in Atlas.

```bash
npm install
npm --prefix client install
cp .env.example .env
```

Edit `.env`: set `MONGODB_URI` and replace `JWT_SECRET` with a unique random value of at least 32 characters. For a local MongoDB instance, the URI can be:

```text
mongodb://127.0.0.1:27017/launchboard
```

Start the API and frontend:

```bash
npm run dev
```

- Web app: http://localhost:5173
- API health: http://localhost:5051/api/health

The first registered account gets its own workspace. To invite a teammate, they must first register; workspace owners and admins can then add their email from the board.

## Docker

```bash
export JWT_SECRET="$(openssl rand -hex 32)"
docker compose up --build
```

Open http://localhost:5051. Docker Compose stores MongoDB data in its named `mongo-data` volume. The compose configuration is intended for local development/demo use; production should use managed MongoDB, HTTPS, a managed secret store, and a persistent object store for uploaded files.

## API

All task, workspace, and activity endpoints require a signed-in user. Task operations also require membership in the task's workspace.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register and create a starter workspace |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Clear the session cookie |
| GET | `/api/auth/me` | Current user |
| GET / POST | `/api/workspaces` | List or create workspaces |
| POST | `/api/workspaces/:id/members` | Add a workspace member (owner/admin) |
| GET | `/api/tasks?workspace=...` | Search, filter, sort, and paginate |
| POST | `/api/tasks` | Create a task (multipart form supports one attachment) |
| GET / PUT / DELETE | `/api/tasks/:id` | Read, update, or remove a task |
| PATCH | `/api/tasks/:id/status` | Move a task between board columns |
| GET | `/api/tasks/export?workspace=...` | Download a workspace CSV |
| GET | `/api/activity?workspace=...` | Read recent workspace activity |

## Test and build

Start MongoDB first; tests use a uniquely named temporary database and drop only that test database afterward.

```bash
npm test
npm run build
```

CI runs the API/React tests and production build against a MongoDB service on pushes and pull requests.

## Deployment and demo

Public demo: https://launchboard-production.up.railway.app

The demo runs on Railway with a MongoDB service. It includes a disposable account and sample launch tasks for evaluation. The deployment is configured with `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and `NODE_ENV=production`; the API serves the built React application from `client/dist`.

For another deployment, provision MongoDB Atlas and a Node-capable host, configure the same variables, then run `npm run build && npm start`. Enable HTTPS and use managed persistent storage for attachments before production use.

## Screenshots

![LaunchBoard login](docs/screenshots/launchboard-login.png)

![LaunchBoard registration](docs/screenshots/launchboard-register.png)

![LaunchBoard Kanban board](docs/screenshots/launchboard-board.png)

![Public Railway demo](docs/screenshots/launchboard-public-demo.png)

## Code0 development notes

I used Code0 for the following development activities:

1. Traced the authenticated task-creation flow from the React form through the API, authentication middleware, and Mongoose task model.
2. Reviewed workspace authorization for task listing, status updates, attachment downloads, and member invitation.
3. Asked for missing test scenarios and reviewed the MongoDB-backed workflow test.
4. Used Code0 while debugging application failures and reviewing affected code.
5. Used Code0 to plan potential future improvements, including password reset and rate limiting.

I independently reviewed the relevant code and ran the test suite and production build before accepting any verified suggestion. Password reset and rate limiting remain planned improvements and are not implemented in the current application.

## Known limitations

- Invitations only add users who have already registered; no email invitation delivery is configured.
- The launch board is not a full release-management system: it does not model build pipelines, environments, approvals, or release artifacts.
- Uploads are stored on the application filesystem; use durable object storage for a multi-instance deployment.
- The app has no password reset, rate limiting, or audit retention controls.
