# Hypomax Anonymous Chat API

Backend implementation for the Anonymous Chat interview task.

## Deployment

- Live API (Render): [https://hypomax-chat.onrender.com/](https://hypomax-chat.onrender.com/)
- Hosting: Render
- Redis: Upstash
- Database: Neon Postgres

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables:
   - `DATABASE_URL` (default: `postgresql://postgres:postgres@localhost:5432/chat`)
   - `REDIS_URL` (default: `redis://127.0.0.1:6379`)
   - `PORT` (default: `3000`)

3. Run the application:

   ```bash
   npm run start:dev
   ```

4. Build for production:
   ```bash
   npm run build
   ```

## API

- `POST /api/v1/login`
- `GET /api/v1/rooms`
- `POST /api/v1/rooms`
- `GET /api/v1/rooms/:id`
- `DELETE /api/v1/rooms/:id`
- `GET /api/v1/rooms/:id/messages`
- `POST /api/v1/rooms/:id/messages`

## Request payloads

Examples of JSON payloads for the POST endpoints.

- `POST /api/v1/login`

```json
{
  "username": "alice"
}
```

- `POST /api/v1/rooms`

Requires authentication (send `Authorization: Bearer <token>` header).

```json
{
  "name": "General-Chat"
}
```

- `POST /api/v1/rooms/:id/messages`

Requires authentication (send `Authorization: Bearer <token>` header).

```json
{
  "content": "Hello everyone!"
}
```

## WebSocket

Namespace: `/chat`
Query params: `token`, `roomId`

Socket events follow the contract:

- `room:joined`
- `room:user_joined`
- `message:new`
- `room:user_left`
- `room:deleted`
