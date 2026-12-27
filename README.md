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

The Code0 VS Code extension is installed, and I opened the selected `frigga-assessment` VS Code window. VS Code's focus/input guard rejected the command-palette action before Code0 could be invoked, so I could not verify a successful Code0 interaction. This README does **not** claim Code0 generated or reviewed these changes.

Before submitting, use Code0 in VS Code for at least three real activities, independently verify each result, and replace this note with the actual prompts, findings, verification, and outcome. Good bounded activities:

1. Ask Code0 to trace the authenticated task-create request from the React form to the Mongoose model; compare its trace with the routes and schema.
2. Ask Code0 to review workspace authorization on task listing, status changes, and attachment downloads; verify any findings with tests.
3. Ask Code0 to explain the MongoDB-backed workflow test and suggest an edge case; add and run a test only if the suggestion is valid.

Do not present suggested activities as completed work. The submitted implementation and its tests should be reviewed and understood by the applicant.

## Known limitations

- Invitations only add users who have already registered; no email invitation delivery is configured.
- The launch board is not a full release-management system: it does not model build pipelines, environments, approvals, or release artifacts.
- Uploads are stored on the application filesystem; use durable object storage for a multi-instance deployment.
- The app has no password reset, rate limiting, or audit retention controls.
