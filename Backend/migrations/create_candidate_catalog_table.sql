-- Enable pgvector extension if not already enabled
CREATE EXTENSION IF NOT EXISTS vector;

-- Create candidate_catalog_items table for Epic 3 (Gap Analysis & Smart Shopping Recommendations)
CREATE TABLE IF NOT EXISTS candidate_catalog_items (
    id VARCHAR PRIMARY KEY,
    name VARCHAR NOT NULL,
    target_audience VARCHAR NOT NULL,
    master_category VARCHAR NOT NULL,
    sub_category VARCHAR NOT NULL,
    color_family VARCHAR NOT NULL,
    is_neutral_anchor BOOLEAN NOT NULL DEFAULT FALSE,
    seasonality TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
    clip_embedding vector(512) NOT NULL,
    image_url TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- B-Tree indexes for fast categorical/attribute filtering
CREATE INDEX IF NOT EXISTS idx_candidate_items_target_audience ON candidate_catalog_items (target_audience);
CREATE INDEX IF NOT EXISTS idx_candidate_items_master_category ON candidate_catalog_items (master_category);
CREATE INDEX IF NOT EXISTS idx_candidate_items_color_family ON candidate_catalog_items (color_family);
CREATE INDEX IF NOT EXISTS idx_candidate_items_is_neutral_anchor ON candidate_catalog_items (is_neutral_anchor);

-- HNSW Vector Index on clip_embedding using cosine distance
CREATE INDEX IF NOT EXISTS idx_candidate_items_clip_hnsw 
ON candidate_catalog_items 
USING hnsw (clip_embedding vector_cosine_ops);
