-- =============================================================================
-- Migration: 003_create_personalization_tables.sql
-- Description: Creates schemas for EPIC-3 Adaptive Personalization & Dynamic Variety:
--              1. user_style_profiles (multi-category 512-d centroids)
--              2. interaction_history (likes, dislikes, saves, wears, swaps)
--              3. wear_logs (wear frequency and recency tracking)
-- =============================================================================

-- Ensure required PostgreSQL extensions exist
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;

-- -----------------------------------------------------------------------------
-- 1. Table: user_style_profiles
-- Stores learned taste centroids per user per style aesthetic category
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_style_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    style_category VARCHAR(64) NOT NULL,
    centroid_embedding vector(512),
    interaction_count INTEGER NOT NULL DEFAULT 0,
    last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_style_profile_category UNIQUE (user_id, style_category)
);

-- Indexes for user_style_profiles
CREATE INDEX IF NOT EXISTS idx_user_style_profiles_user_id 
    ON user_style_profiles (user_id);

CREATE INDEX IF NOT EXISTS idx_user_style_profiles_category 
    ON user_style_profiles (style_category);

CREATE INDEX IF NOT EXISTS idx_user_style_profiles_centroid 
    ON user_style_profiles USING hnsw (centroid_embedding vector_cosine_ops);


-- -----------------------------------------------------------------------------
-- 2. Table: interaction_history
-- Logs fine-grained user actions (likes, dislikes, saves, wears, swaps)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS interaction_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outfit_id UUID,
    clothing_item_id UUID REFERENCES clothing_items(id) ON DELETE SET NULL,
    interaction_type VARCHAR(32) NOT NULL,
    style_category VARCHAR(64),
    item_embedding vector(512),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for interaction_history
CREATE INDEX IF NOT EXISTS idx_interaction_history_user_id 
    ON interaction_history (user_id);

CREATE INDEX IF NOT EXISTS idx_interaction_history_item_id 
    ON interaction_history (clothing_item_id);

CREATE INDEX IF NOT EXISTS idx_interaction_history_type 
    ON interaction_history (interaction_type);

CREATE INDEX IF NOT EXISTS idx_interaction_history_category 
    ON interaction_history (style_category);

CREATE INDEX IF NOT EXISTS idx_interaction_history_created_at 
    ON interaction_history (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_interaction_history_embedding 
    ON interaction_history USING hnsw (item_embedding vector_cosine_ops);


-- -----------------------------------------------------------------------------
-- 3. Table: wear_logs
-- Records item wear history for frequency penalties and wardrobe rotation
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS wear_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    clothing_item_id UUID NOT NULL REFERENCES clothing_items(id) ON DELETE CASCADE,
    outfit_id UUID,
    worn_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for wear_logs
CREATE INDEX IF NOT EXISTS idx_wear_logs_user_id 
    ON wear_logs (user_id);

CREATE INDEX IF NOT EXISTS idx_wear_logs_clothing_item_id 
    ON wear_logs (clothing_item_id);

CREATE INDEX IF NOT EXISTS idx_wear_logs_worn_at 
    ON wear_logs (worn_at DESC);


-- -----------------------------------------------------------------------------
-- 4. Row Level Security (RLS) & Isolation Policies (Supabase / Postgres)
-- -----------------------------------------------------------------------------
ALTER TABLE user_style_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE interaction_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE wear_logs ENABLE ROW LEVEL SECURITY;

-- user_style_profiles RLS policies
DROP POLICY IF EXISTS user_style_profiles_owner_all ON user_style_profiles;
CREATE POLICY user_style_profiles_owner_all ON user_style_profiles
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- interaction_history RLS policies
DROP POLICY IF EXISTS interaction_history_owner_all ON interaction_history;
CREATE POLICY interaction_history_owner_all ON interaction_history
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- wear_logs RLS policies
DROP POLICY IF EXISTS wear_logs_owner_all ON wear_logs;
CREATE POLICY wear_logs_owner_all ON wear_logs
    FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
