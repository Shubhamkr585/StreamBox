-- StreamBox Database Schema Definition
-- Supports PostgreSQL with UUID extension

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Define Video Status Enum if not exists
DO $$ BEGIN
    CREATE TYPE video_status AS ENUM (
        'UPLOAD_PENDING',
        'UPLOADED',
        'PROCESSING',
        'READY',
        'FAILED'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Videos Table
CREATE TABLE IF NOT EXISTS videos (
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

-- Compound Keyset / Feed Index (Milestone 5.3)
-- Optimizes SELECT * FROM videos WHERE status = 'READY' AND (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3
CREATE INDEX IF NOT EXISTS idx_ready_videos_feed 
ON videos (created_at DESC, id DESC) 
WHERE status = 'READY';

-- Index on owner_id for user channel / profile queries
CREATE INDEX IF NOT EXISTS idx_videos_owner_id ON videos(owner_id);

-- 3. Watch Progress Table (Milestone 7)
-- Composite primary key on (user_id, video_id)
CREATE TABLE IF NOT EXISTS watch_progress (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
    position_seconds FLOAT NOT NULL DEFAULT 0,
    duration_seconds FLOAT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    PRIMARY KEY (user_id, video_id)
);

-- Index for retrieving user continue watching list
CREATE INDEX IF NOT EXISTS idx_watch_progress_user ON watch_progress(user_id, updated_at DESC);
