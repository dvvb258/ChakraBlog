-- Backfill AuditableEntity.created_by from legacy created_by_user_id before dropping the redundant column.
UPDATE blog.articles
SET created_by = created_by_user_id
WHERE created_by IS NULL
  AND created_by_user_id IS NOT NULL;

-- Remove unused blog columns to match the public frontend contract.
DROP INDEX IF EXISTS blog.ix_blog_articles_status;

ALTER TABLE blog.articles
    DROP COLUMN IF EXISTS cover_color,
    DROP COLUMN IF EXISTS cover_url,
    DROP COLUMN IF EXISTS created_by_user_id,
    DROP COLUMN IF EXISTS status;

ALTER TABLE blog.categories
    DROP COLUMN IF EXISTS description,
    DROP COLUMN IF EXISTS icon;

-- Lookup index covering both active and soft-deleted rows for AI source_link deduplication and quota checks.
-- Keeps existing partial unique index ix_blog_articles_source_link (WHERE is_del = false) compliant with repository rules.
CREATE INDEX IF NOT EXISTS ix_blog_articles_source_link_all
    ON blog.articles (source_link)
    WHERE source_link IS NOT NULL;
