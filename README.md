<div align="center">

# 📺 StreamBox
### Distributed Adaptive Bitrate Video Streaming & Processing Platform

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22.x-green?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js&logoColor=white)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7.x-DC382D?logo=redis&logoColor=white)](https://redis.io/)
[![BullMQ](https://img.shields.io/badge/BullMQ-5.x-orange)](https://docs.bullmq.io/)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-HLS%2FAAC-007808?logo=ffmpeg&logoColor=white)](https://ffmpeg.org/)
[![AWS S3](https://img.shields.io/badge/AWS%20S3-Object%20Storage-569A31?logo=amazons3&logoColor=white)](https://aws.amazon.com/s3/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

<p align="center">
  A distributed, cloud-native video platform featuring direct-to-object-storage ingestion via presigned URLs, asynchronous multi-resolution HLS transcoding workers with BullMQ and FFmpeg, compound cursor-based feed pagination, and versioned Redis caching.
</p>

[Architecture](#-system-architecture) •
[Execution Pipelines](#-core-execution-pipelines) •
[Technical Highlights](#-technical-highlights--engineering-decisions) •
[Database Schema](#-database-schema--indexing) •
[API Reference](#-api-reference) •
[Quickstart](#-quickstart--local-setup)

---

</div>

## 📖 Overview

**StreamBox** is an end-to-end video streaming platform engineered to solve the core architectural bottlenecks of media applications: high-bandwidth media ingestion, CPU-intensive encoding workloads, non-scalable database pagination during continuous scrolling, and stateful cross-device playback synchronization.

By decoupling the ingestion and processing workloads from the API request lifecycle, StreamBox guarantees that web services remain responsive while media processing scales independently across worker nodes.

---

## ✨ Key Features

- **Direct-to-S3 Ingestion**: Generates short-lived AWS S3 presigned PUT URLs, offloading raw binary file transfers directly to object storage with zero application server bandwidth overhead.
- **Asynchronous Transcoding Engine**: Distributed worker processes powered by **BullMQ** and **Redis** handle media encoding with exponential backoff retries, concurrency limits, and idempotent job execution.
- **Adaptive Bitrate Streaming (ABR)**: Ingested videos are transcoded via **FFmpeg** into multi-bitrate **Apple HLS** streams (1080p, 720p, 360p) with strict GOP keyframe alignment (`-g 48 -keyint_min 48 -sc_threshold 0`), enabling instant bitrate switching in **HLS.js**.
- **Resolution Safety Guard**: Prevents visual degradation by never upscaling lower-resolution source files (e.g., a 720p source generates only 720p and 360p renditions).
- **$O(1)$ Keyset Cursor Pagination**: Eliminates high-offset database scan penalties by using compound cursor conditions `(created_at, id) < ($1, $2)` backed by a partial composite B-tree index.
- **Versioned Cache-Aside Pattern**: Employs an atomic monotonic version invalidation pattern (`INCR cache:feed:version`) in Redis to eliminate blocking `KEYS *` scans and avoid cache stampedes.
- **Resilient Playback Tracking**: Persists watch progress using throttled client-side events paired with PostgreSQL atomic `ON CONFLICT` upserts and dynamic "Continue Watching" filtering.
- **Dual Storage Support**: Built-in support for both AWS S3 object storage and a local storage emulator for rapid offline development.

---

## 🏛 System Architecture

StreamBox adopts a modular monolith structure with independent API and worker processes to ensure media encoding workloads never compete with API traffic for CPU or memory.

```mermaid
flowchart TD
    subgraph Client ["Client Layer"]
        UI["Next.js 15 Frontend<br/>(React 19 + HLS.js Player)"]
    end

    subgraph API ["Application API (Node.js / Express)"]
        AuthMod["Auth Module (JWT)"]
        UploadMod["Upload Module"]
        FeedMod["Feed Module (Cursor Keyset)"]
        PlayMod["Playback Session Module"]
        ProgMod["Watch Progress Module"]
    end

    subgraph Storage ["Object Storage (AWS S3 / Emulator)"]
        S3Orig["s3://originals/{userId}/{videoId}/source.mp4"]
        S3HLS["s3://hls/{videoId}/<br/>(master.m3u8, 360p, 720p, 1080p)"]
    end

    subgraph Queues ["Queue & Cache (Redis 7)"]
        BullQueue[("BullMQ Queue<br/>'video-processing'")]
        RedisCache[("Redis Cache<br/>(Feed & Metadata)")]
    end

    subgraph Workers ["Media Worker Process"]
        Worker["Dedicated Transcode Worker<br/>(Concurrency: 2)"]
        FFprobe["FFprobe (Stream Inspector)"]
        FFmpeg["FFmpeg (ABR Transcoder)"]
    end

    subgraph DB ["Primary Relational Storage"]
        Postgres[("PostgreSQL 16<br/>(Users, Videos, WatchProgress)")]
    end

    %% Ingestion Flow
    UI -->|"1. POST /api/videos/upload-url"| UploadMod
    UploadMod -->|"2. Return Presigned PUT URL"| UI
    UI -->|"3. Direct PUT Upload (Bypasses API)"| S3Orig
    UI -->|"4. POST /api/videos/:id/complete"| UploadMod
    UploadMod -->|"5. HeadObject Verify & Enqueue"| BullQueue

    %% Processing Flow
    BullQueue -->|"6. Pull Job (Stable ID)"| Worker
    Worker -->|"7. Download Source MP4"| S3Orig
    Worker -->|"8. Probe Metadata"| FFprobe
    Worker -->|"9. Multi-Res HLS Transcode"| FFmpeg
    Worker -->|"10. Upload Playlists & TS Segments"| S3HLS
    Worker -->|"11. Set Status: READY"| Postgres
    Worker -->|"12. Invalidate Feed Version"| RedisCache

    %% Feed & Playback Flow
    UI -->|"13. GET /api/videos (Cursor Keyset)"| FeedMod
    FeedMod <-->|"14. Cache Read / Populate"| RedisCache
    FeedMod -->|"15. Index-Assisted Keyset Scan"| Postgres
    UI -->|"16. GET /api/playback/:id"| PlayMod
    UI -->|"17. Fetch HLS Chunks"| S3HLS
    UI -->|"18. PUT /api/videos/:id/progress"| ProgMod
    ProgMod -->|"19. Atomic UPSERT (ON CONFLICT)"| Postgres
```

---

## ⚡ Core Execution Pipelines

### 1. Ingestion Pipeline
```
[Browser] ──(1. Request Presigned URL)──> [Express API]
[Browser] <──(2. Signed URL & Video ID)── [Express API]
[Browser] ════(3. Direct Binary PUT)════> [AWS S3 Bucket]
[Browser] ──(4. Confirm Upload)─────────> [Express API] ──(5. Verify S3 Object)──> [BullMQ]
```
- The client requests a short-lived presigned PUT URL (`POST /api/videos/upload-url`).
- The backend validates MIME type and file size, reserves an `UPLOAD_PENDING` record in PostgreSQL, and generates a scoped S3 presigned URL with a 15-minute expiration.
- The browser streams raw video bytes directly to object storage.
- Upon completion, `POST /api/videos/:videoId/complete` executes a `HeadObject` check against S3, validates object metadata, marks the video `UPLOADED`, and enqueues a background processing job.

### 2. Transcoding Pipeline
```
[BullMQ Queue] ──(Job Delivery)──> [Video Worker]
                                         │
                 ┌───────────────────────┴───────────────────────┐
                 ▼                                               ▼
         [FFprobe Inspector]                            [FFmpeg Transcoder]
         - Duration & Dimensions                        - 360p / 720p / 1080p
         - Codec & Bitrate                              - 4s Aligned Segments
                 │                                               │
                 └───────────────────────┬───────────────────────┘
                                         ▼
                            [Verify & Upload to S3]
                                         │
                 ┌───────────────────────┴───────────────────────┐
                 ▼                                               ▼
        [PostgreSQL Update]                             [Redis Invalidation]
        - Status: READY                                 - INCR cache:feed:version
        - hls_master_key                                - Delete Metadata Cache
```
- A dedicated background worker pulls jobs from the BullMQ queue under strict concurrency throttling (`WORKER_CONCURRENCY=2`).
- The worker downloads the source file into an isolated temporary workspace, inspects metadata with **FFprobe**, and executes multi-bitrate HLS transcoding with **FFmpeg**.
- Rendition playlists and media segments are uploaded to the destination S3 prefix.
- The worker verifies the presence of `master.m3u8` in storage before atomically promoting the database record to `READY` and incrementing the Redis feed version counter.
- Local temporary workspaces are purged in a `finally` block to prevent disk exhaustion.

### 3. Playback & Continuity Pipeline
```
[Browser (HLS.js)] ──(1. GET /api/playback/:id)──> [Express API]
[Browser (HLS.js)] <──(2. master.m3u8 URL)─────── [Express API]
[Browser (HLS.js)] ──(3. Fetch master.m3u8)─────> [Object Storage]
[Browser (HLS.js)] ──(4. Stream .ts Chunks)─────> [Object Storage]
[Browser (HLS.js)] ──(5. Throttled Sync 10s)────> [Progress API] ──> [PostgreSQL UPSERT]
```
- The video player fetches authorized session metadata from `GET /api/playback/:videoId`.
- **HLS.js** attaches to the HTML5 video element via Media Source Extensions (MSE), dynamically selecting quality renditions based on real-time bandwidth and buffer conditions.
- The client-side progress reporter batches playback updates, firing every 10–15 seconds, on `pause`, on user `seek`, and on page unload.
- Updates are written to PostgreSQL using an atomic `ON CONFLICT (user_id, video_id) DO UPDATE` statement.

---

## 🔬 Technical Highlights & Engineering Decisions

### 1. Adaptive Bitrate Matrix & Keyframe Synchronization
To ensure seamless rendition transitions without audio pops or decoding stalls, all variants are encoded with synchronized Presentation Time Stamps (PTS):

| Rendition | Resolution | Video Bitrate | Audio Bitrate | Max Bitrate | Buffer Size | Target Device |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **360p** | $640 \times 360$ | 800 kbps | 96 kbps | 856 kbps | 1200 kbps | Low-bandwidth mobile |
| **720p** | $1280 \times 720$ | 2500 kbps | 128 kbps | 2675 kbps | 3750 kbps | Standard broadband |
| **1080p**| $1920 \times 1080$| 5000 kbps | 192 kbps | 5350 kbps | 7500 kbps | High-speed desktop |

```bash
# Keyframe alignment parameters:
-sc_threshold 0 -g 48 -keyint_min 48 -hls_time 4 -hls_playlist_type vod
```
- **GOP Alignment**: At 24 fps, a Group of Pictures (GOP) size of 48 forces an I-frame every 2 seconds.
- **Segment Length**: 4-second segments ensure that every segment boundary aligns precisely with an I-frame across all renditions.

### 2. Keyset Cursor Pagination
Standard `OFFSET` pagination degrades to $O(N)$ query times because database engines must scan and discard all preceding rows. StreamBox uses compound cursor comparison:
```sql
SELECT 
    v.id, v.title, v.duration_seconds, v.created_at, u.name as owner_name
FROM videos v
JOIN users u ON v.owner_id = u.id
WHERE v.status = 'READY'
  AND (v.created_at, v.id) < ($1, $2)
ORDER BY v.created_at DESC, v.id DESC
LIMIT 21;
```
- Probing `limit + 1` (21 rows) determines the presence of subsequent pages without executing an expensive `COUNT(*)` query.
- Backed by the partial composite B-tree index `idx_ready_videos_feed`, queries execute in constant $O(1)$ time.

### 3. Versioned Cache Invalidation
Executing wildcard key deletion (`KEYS cache:videos:feed:*`) is an $O(N)$ blocking operation that halts single-threaded Redis event loops. StreamBox implements an atomic version counter:
- Feed cache key structure: `cache:videos:feed:v{version}:{cursor}:{limit}`
- When a new video transitions to `READY`, the worker increments the version:
  ```typescript
  await redis.incr('cache:feed:version');
  ```
- New requests read from and populate the new version key namespace, while obsolete entries expire automatically via their 60-second TTL.

---

## 📊 Database Schema & Indexing

```sql
-- 1. Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Videos Table
CREATE TYPE video_status AS ENUM ('UPLOAD_PENDING', 'UPLOADED', 'PROCESSING', 'READY', 'FAILED');

CREATE TABLE videos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT DEFAULT '',
    status video_status NOT NULL DEFAULT 'UPLOAD_PENDING',
    original_key TEXT NOT NULL,
    hls_master_key TEXT DEFAULT NULL,
    duration_seconds FLOAT DEFAULT 0,
    width INTEGER DEFAULT 0,
    height INTEGER DEFAULT 0,
    size_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Partial Composite Index for Keyset Pagination
CREATE INDEX idx_ready_videos_feed 
ON videos (created_at DESC, id DESC) 
WHERE status = 'READY';

-- 3. Watch Progress Table (Composite PK)
CREATE TABLE watch_progress (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    position_seconds FLOAT NOT NULL DEFAULT 0,
    duration_seconds FLOAT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (user_id, video_id)
);

CREATE INDEX idx_watch_progress_user ON watch_progress(user_id, updated_at DESC);
```

---

## 📡 API Reference

### Authentication
| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new user account | No |
| `POST` | `/api/auth/login` | Authenticate and obtain JWT token | No |
| `GET` | `/api/auth/me` | Fetch authenticated profile | Yes |

### Media Ingestion
| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/videos/upload-url` | Generate S3 presigned PUT upload URL | Yes |
| `POST` | `/api/videos/:id/complete`| Verify S3 upload & enqueue transcode job | Yes |
| `GET` | `/api/videos/:id/status` | Lightweight status polling (`UPLOAD_PENDING` $\to$ `READY`) | No |

### Discovery & Playback
| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/videos?limit=20&cursor=...` | Keyset cursor-paginated video feed | No |
| `GET` | `/api/videos/:id` | Fetch video metadata (Redis cached) | No |
| `GET` | `/api/playback/:id` | Retrieve authorized HLS master playlist URL | No |
| `PUT` | `/api/videos/:id/progress`| Persist watch progress (Throttled SQL UPSERT) | Yes |
| `GET` | `/api/videos/:id/progress`| Fetch saved playback position | Yes |
| `GET` | `/api/videos/continue-watching` | Retrieve in-progress videos (<95% completed) | Yes |

---

## 🏃 Quickstart & Local Setup

### Option 1: Docker Compose (Recommended)

1. Clone the repository:
   ```bash
   git clone https://github.com/Shubhamkr585/StreamBox.git
   cd StreamBox
   ```
2. Copy environment template:
   ```bash
   cp .env.example .env
   ```
3. Start all services:
   ```bash
   docker-compose up --build
   ```
4. Access applications:
   - **Frontend UI**: `http://localhost:3000`
   - **API Server**: `http://localhost:5000`
   - **Healthcheck**: `http://localhost:5000/health`

---

### Option 2: Local Development (Bare Metal)

#### Prerequisites
- Node.js >= 20.x
- PostgreSQL running on port `5432`
- Redis running on port `6379`
- FFmpeg (cross-platform static binaries resolved automatically)

#### 1. Install Dependencies
```bash
npm install --prefix backend
npm install --prefix frontend
```

#### 2. Database Migration & Seeding
```bash
npm run migrate
npm run seed      # Optional: Populates demo user and sample videos
```

#### 3. Start Development Services
- **Terminal 1 — API Server**:
  ```bash
  npm run dev:api
  ```
- **Terminal 2 — Background Worker**:
  ```bash
  npm run dev:worker
  ```
- **Terminal 3 — Next.js Frontend**:
  ```bash
  npm run dev:frontend
  ```

---

## 🧪 Acceptance Testing

Run the automated test suite to verify end-to-end ingestion, storage verification, queue execution, cache invalidation, and progress sync:

```bash
npm run test:backend
```

```
============================================================
🧪 Starting StreamBox End-to-End Acceptance Tests...
============================================================
[Test 0] Verifying database schema & tables...
  ✅ Database schema verified
[Test 1] Testing Healthcheck API...
  ✅ Healthcheck responded with status: healthy
[Test 2] Testing User Registration & Authentication...
  ✅ User registered successfully with JWT token
  ✅ User login verified successfully
[Test 3] Testing Direct Upload URL Generation (Milestone 2)...
  ✅ Presigned upload URL generated for video ID
[Test 4] Testing Direct Storage PUT Upload...
  ✅ Direct upload to storage emulator succeeded
[Test 5] Testing Upload Completion & Queue Enqueue...
  ✅ Upload verified in storage; status updated to UPLOADED and queued!
[Test 6] Testing Redis Cache-Aside & Invalidation (Milestone 6)...
  ✅ Versioned cache invalidation incremented version
[Test 7] Testing Playback Progress UPSERT & Resume (Milestone 7)...
  ✅ Watch progress UPSERT succeeded
  ✅ Watch progress restored accurately on resume
============================================================
🎉 All acceptance test suites executed successfully!
============================================================
```

---

## 🛠 Tech Stack

| Component | Technology | Rationale |
| :--- | :--- | :--- |
| **Frontend** | Next.js 15, React 19, Tailwind CSS | Fast, accessible, modern server and client components |
| **Media Player** | HLS.js | MSE-based adaptive bitrate streaming and quality controls |
| **Backend API** | Node.js, Express, TypeScript | Modular monolith architecture, structured typing, high throughput |
| **Task Queue** | BullMQ, Redis 7 | Atomic Redis-backed job scheduling with at-least-once delivery |
| **Media Engine** | FFmpeg, FFprobe | Industry-standard codec conversion and adaptive stream segmenting |
| **Database** | PostgreSQL 16 | Relational consistency, compound keyset indexing, atomic upserts |
| **Caching** | Redis 7 | High-performance cache-aside caching with versioned invalidation |
| **Storage** | AWS S3 / Local Emulator | Durable object storage for source MP4s and HLS playlists/segments |
| **Containers** | Docker, Docker Compose | Consistent multi-service container orchestration |

---

## 📄 License
This project is open-source and licensed under the [MIT License](LICENSE).
