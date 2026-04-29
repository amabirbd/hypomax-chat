# Architecture Overview

## Components

- **NestJS**: framework for controllers, services, modules, and gateway.
- **PostgreSQL + Drizzle ORM**: persistent storage for users, rooms, and messages.
- **Redis**: session storage, active room user tracking, pub/sub for socket events.
- **Socket.io**: WebSocket gateway with Redis adapter for multi-instance fan-out.

### Diagram
```mermaid
flowchart TD
    Client((Client)) <-->|REST & WebSocket| NestJS[NestJS App Instance]
    NestJS <-->|Read/Write| Postgres[(PostgreSQL)]
    NestJS <-->|Cache & Pub/Sub| Redis[(Redis)]
    Redis -.->|Adapter/Fan-out| OtherNest[Other NestJS Instances]
```

## Session Strategy

- Session tokens are opaque strings stored in Redis under `session:<token>`.
- Each token holds `userId`, `username`, and `createdAt`.
- Tokens expire after 24 hours using Redis TTL.
- `POST /login` generates a new token for each request and returns the existing user if the username already exists.

## Redis Pub/Sub

- REST endpoints publish `message:new` and `room:deleted` events to Redis.
- The Socket.io gateway subscribes to those channels and broadcasts the events to all connected clients in the room.
- The Socket.io Redis adapter is also configured for cross-instance room membership.

## Estimated Concurrent Capacity

- **Single Instance Estimate**: ~5,000 to 10,000 concurrent WebSocket connections.
- **Reasoning**: Node.js operates on a single-threaded event loop. A basic Socket.io connection uses relatively little memory (~20KB per socket), meaning 10,000 connections will only consume around 200MB of RAM. However, the bottleneck will likely be CPU overhead during message broadcasts. Since REST endpoints also share this single Node.js thread, high message volume (e.g., thousands of messages per second) and Redis/DB operations could cause event loop lag. 10k connections is a safe theoretical maximum before encountering significant latency under typical chat loads.

## Scaling Notes (To Scale 10x)

- Active users are tracked in Redis sets and counts, so multi-instance state is centralized.
- The gateway uses Redis adapter plus Redis pub/sub for real-time fan-out.
- **Horizontal Scaling**: To scale 10x, add horizontal NestJS instances behind a load balancer (using sticky sessions or Redis adapter for WebSocket routing) and ensure Redis is clustered/managed.
- **Database Scaling**: Additional scaling improvements would include read replicas for PostgreSQL, message batching (writing messages in chunks rather than individually), and Redis partitioning.

## Limitations

- Current message cursor uses createdAt as the paging anchor, which is sufficient for this implementation but may require stronger ordering guarantees under high write concurrency.
- No user registration is implemented by design; usernames are the only identifier.
- Room cleanup removes active state in Redis, but connected sockets still rely on client-side closure after `room:deleted`.
