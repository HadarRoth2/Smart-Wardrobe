-- =============================================================================
-- Migration: 004_add_nfc_uid_and_status_to_clothing_items.sql
-- Description: Adds NFC hardware tracking (NTAG215 UID) and item status
--              to clothing_items table with backward compatibility.
-- =============================================================================

-- 1. Add nfc_uid column (stores 7-byte hex string, e.g. '04:72:7D:75:D5:2A:81')
ALTER TABLE clothing_items 
ADD COLUMN IF NOT EXISTS nfc_uid VARCHAR(64) UNIQUE;

-- 2. Create index on nfc_uid for fast hardware scan lookups
CREATE INDEX IF NOT EXISTS idx_clothing_items_nfc_uid 
ON clothing_items (nfc_uid);

-- 3. Add status column (in_wardrobe, in_laundry, donated, archived)
ALTER TABLE clothing_items 
ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'in_wardrobe';

-- 4. Create index on status for quick closet/laundry queries
CREATE INDEX IF NOT EXISTS idx_clothing_items_status 
ON clothing_items (status);

-- 5. Backfill status for existing rows based on is_in_closet
UPDATE clothing_items 
SET status = CASE 
    WHEN is_in_closet = false THEN 'in_laundry' 
    ELSE 'in_wardrobe' 
END
WHERE status IS NULL OR status = 'in_wardrobe';
