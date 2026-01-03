# Knowledge Base API

A multi-tenant knowledge base backend service with event-driven duplicate detection.

### Installation

```bash
cd knowledge-base-api
pnpm install
```

### Database Setup

SQLite database is created automatically on first run. No setup required!

Optionally configure in `.env`:

```bash
cp .env.example .env
```

```
DATABASE_URL=./data/knowledge_base.db
PORT=3001
```

Create tables:

```bash
pnpm db:push
```

### Running

Development mode:

```bash
pnpm dev
```

Production:

```bash
pnpm build
pnpm start
```

### Testing API Endpoints

An `api.http` file is included for testing all API endpoints. Use it with the [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client) VS Code extension or JetBrains HTTP Client.

## Tech Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: Fastify
- **Database**: SQLite (file-based, no setup required)
- **ORM**: Drizzle ORM
- **Validation**: Zod

## Project Structure

```
knowledge-base-api/
├── src/
│   ├── index.ts              # Entry point
│   ├── db/
│   │   ├── index.ts          # Database connection
│   │   └── schema.ts         # Drizzle schema definitions
│   ├── routes/
│   │   ├── articles.ts       # Article endpoints
│   │   ├── tenants.ts        # Tenant endpoints
│   │   └── topics.ts         # Topic endpoints
│   ├── services/
│   │   ├── articleService.ts # Article business logic
│   │   ├── tenantService.ts  # Tenant business logic
│   │   └── topicService.ts   # Topic business logic
│   ├── events/
│   │   ├── eventBus.ts       # Typed event emitter
│   │   └── duplicateHandler.ts # Duplicate warning consumer
│   └── types/
│       └── index.ts          # TypeScript types & Zod schemas
├── schema.dbml               # Database schema (DBML format)
├── drizzle.config.ts         # Drizzle configuration
├── package.json
├── tsconfig.json
└── README.md
```

## Features

- **Multi-tenant**: Each tenant manages their own knowledge articles
- **CRUD Operations**: Full create, read, update, delete for articles, tenants, and topics
- **Filtering**: Search articles by title/alias, tenant, published year, topic
- **Topics**: Tag articles with multiple topics (many-to-many)
- **Aliases**: Support alternative titles for articles
- **Duplicate Detection**: Event-driven system detects potential duplicates on article creation
- **Atomic Updates**: Article updates are atomic (success or failure, no partial updates)



## Data Model

### ER Diagram

![ER Diagram](./db-diagram.png)

### Entity Descriptions

| Entity | Description |
|--------|-------------|
| **tenants** | Enterprise customers. Each has a name and primary locale. |
| **articles** | Knowledge articles belonging to a tenant. Contains title, body, published year. |
| **aliases** | Alternative titles for an article. One article can have many aliases. |
| **topics** | Tags for grouping articles (e.g., "Billing", "Authentication"). |
| **article_topics** | Junction table for many-to-many relationship between articles and topics. |
| **duplicate_warnings** | Stores detected duplicate relationships for review. |



## API Reference

### Tenants

#### List Tenants
```bash
curl http://localhost:3001/tenants
```

#### Create Tenant
```bash
curl -X POST http://localhost:3001/tenants \
  -H "Content-Type: application/json" \
  -d '{"name": "Acme Inc.", "primaryLocale": "en-US"}'
```

### Topics

#### List Topics
```bash
curl http://localhost:3001/topics
```

#### Create Topic
```bash
curl -X POST http://localhost:3001/topics \
  -H "Content-Type: application/json" \
  -d '{"name": "Billing"}'
```

### Articles

#### List Articles (with filters)
```bash
# All articles
curl http://localhost:3001/articles

# Filter by tenant
curl "http://localhost:3001/articles?tenantId=<tenant-uuid>"

# Filter by title (searches title and aliases)
curl "http://localhost:3001/articles?title=password"

# Filter by published year
curl "http://localhost:3001/articles?publishedYear=2024"

# Filter by topic
curl "http://localhost:3001/articles?topicId=<topic-uuid>"

# Pagination
curl "http://localhost:3001/articles?limit=10&offset=0"
```

#### Create Article
```bash
curl -X POST http://localhost:3001/articles \
  -H "Content-Type: application/json" \
  -d '{
    "tenantId": "<tenant-uuid>",
    "title": "How to reset your password",
    "body": "To reset your password, go to Settings > Security > Reset Password...",
    "publishedYear": 2024,
    "aliases": ["Password reset guide", "Forgot password"],
    "topicIds": ["<topic-uuid>"]
  }'
```

**Response:**
```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "title": "How to reset your password",
  "body": "To reset your password...",
  "publishedYear": 2024,
  "needsReview": false,
  "aliases": ["Password reset guide", "Forgot password"],
  "topics": [{"id": "uuid", "name": "Authentication"}],
  "createdAt": "2024-12-30T...",
  "updatedAt": "2024-12-30T..."
}
```

#### Update Article
```bash
curl -X PUT http://localhost:3001/articles/<article-uuid> \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Updated: How to reset your password",
    "aliases": ["New alias"],
    "topicIds": ["<new-topic-uuid>"]
  }'
```

#### Delete Article
```bash
curl -X DELETE http://localhost:3001/articles/<article-uuid>
```

### Duplicate Warnings

#### List Duplicate Warnings for Tenant
```bash
curl http://localhost:3001/tenants/<tenant-uuid>/duplicates
```

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "newArticleId": "uuid",
      "existingArticleId": "uuid",
      "matchType": "title",
      "matchedValue": "How to reset your password",
      "resolved": false,
      "createdAt": "2024-12-30T..."
    }
  ]
}
```

## Event-Driven Duplicate Detection

### How It Works

1. When a new article is created, the service checks for duplicates within the same tenant
2. Duplicate detection rules:
   - New article title matches existing article title
   - New article title matches existing article alias
   - New article alias matches existing article title
   - New article alias matches existing article alias
3. If duplicates are found, `duplicate_article_warning` events are emitted
4. The event consumer:
   - Logs the duplicate warning
   - Stores the warning in `duplicate_warnings` table
   - Marks the new article with `needsReview: true`

### Event Architecture

![Event Diagram](./event-diagram.png)

### Tradeoffs

**Current approach**: In-memory EventEmitter
- **Pros**: Simple, no external dependencies, synchronous-feeling API
- **Cons**: Events lost on crash, single-process only

**Production alternatives**:
- Redis Pub/Sub for multi-process
- RabbitMQ/Kafka for durability and scale
- PostgreSQL NOTIFY for database-integrated events

## Design Decisions

### Persistence: PostgreSQL + Drizzle

**Why PostgreSQL:**
- ACID transactions for atomic updates
- Excellent for relational data with foreign keys
- Scales well with proper indexing
- Industry standard, well-understood

**Why Drizzle:**
- Type-safe queries with full TypeScript integration
- Lightweight compared to Prisma
- SQL-like API (not hiding SQL complexity)
- Good migration tooling

### Atomic Updates

Article updates use Drizzle's transaction-like behavior:
- If any part fails (e.g., invalid topic ID), the entire update fails
- Aliases and topics are replaced atomically (delete-then-insert)
- No partial state visible to other requests

### Duplicate Detection Matching

Matching is case-insensitive and whitespace-trimmed:
- "Password Reset" matches "password reset"
- " Password Reset " matches "Password Reset"

This catches more duplicates but may have false positives. In production, consider:
- Fuzzy matching (Levenshtein distance)
- Semantic similarity (embeddings)
- Configurable sensitivity

## Tradeoffs & Future Work

### Current Tradeoffs

1. Right now I'm using in-memory events, which is simple but not durable. Production would use a message queue.
2. **Synchronous duplicate check**: Runs before insert. For large datasets, consider async background jobs.
3. **Simple matching**: Exact title/alias match only. Could add fuzzy/semantic matching.
4. **No pagination metadata**: Returns total count but no next/prev URLs.

### Future Improvements

- Full-text search with PostgreSQL `tsvector` or Elasticsearch
- rack article history with a `versions` table
- mport/export articles in bulk
- Add JWT/API key authentication
- Redis cache for frequently accessed articles
- Unit tests for services, integration tests for API

