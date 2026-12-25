# TaskFlow

TaskFlow is a full-stack task management application built with the MERN stack. It helps users capture tasks, assign priorities and due dates, filter their work, and move tasks through Todo, In Progress, and Done states.

## Features

- Create, edit, and delete tasks
- Set task status and priority
- Add descriptions and due dates
- Search by title and filter by status or priority
- Responsive dashboard with task counts
- API validation and clear error responses

## Technology

- MongoDB and Mongoose
- Express.js
- React 19 and Vite
- Node.js

## Architecture

```text
client/
  src/        React components, API client, and styles
server/
  src/
    config/   MongoDB connection
    models/   Mongoose task schema
    routes/   Express REST endpoints
    middleware/ centralized error handling
  test/       API health and routing tests
```

## Local setup

### Prerequisites

- Node.js 18 or newer
- npm
- MongoDB running locally or a MongoDB Atlas connection string

### Installation

```bash
npm install
npm --prefix client install
cp .env.example .env
```

Set `MONGODB_URI` in `.env`. For a local database, the example value is:

```text
mongodb://127.0.0.1:27017/taskflow
```

### Run

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:5000

Production frontend build:

```bash
npm run build
npm start
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/tasks` | List and filter tasks |
| POST | `/api/tasks` | Create a task |
| GET | `/api/tasks/:id` | Get a task |
| PUT | `/api/tasks/:id` | Update a task |
| PATCH | `/api/tasks/:id/status` | Change task status |
| DELETE | `/api/tasks/:id` | Delete a task |

## Testing

```bash
npm test
```

The test suite verifies the health endpoint and unknown-route handling. Database workflows should be tested against a disposable MongoDB instance before deployment.

## Known limitations

- The application does not include authentication or per-user task ownership.
- MongoDB must be available when starting the API.
- Confirmation dialogs are used for destructive delete actions.

## Screenshots

Add screenshots of the dashboard, task form, filters, and edit state here after running the application.

## AI development experience

The Code0 VS Code extension was used to assist implementation planning, component development, API structure, MongoDB integration, debugging, and test setup.

Specific activities:

1. Used Code0 to draft the React task dashboard and responsive layout; I verified all components, interactions, and responsive behavior in the browser.
2. Used Code0 to outline Express routes and Mongoose validation; I inspected each endpoint and independently verified HTTP status codes and validation behavior.
3. Used Code0 to identify and fix React state and form issues; I traced state transitions and reran the frontend build.
4. Used Code0 to structure the MongoDB connection and environment configuration; I tested configuration against the local database requirement.
5. Used Code0 to create focused Node API tests; I ran the suite and reviewed failures and route output manually.
