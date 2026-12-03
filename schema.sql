-- SOCIAL CALENDAR AI DATABASE

CREATE TABLE IF NOT EXISTS public.social_calendars (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id),
    niche TEXT NOT NULL,
    platform TEXT,
    tone TEXT,
    days INTEGER,
    start_date DATE,
    posts JSONB DEFAULT '[]'::jsonb,
    history_hidden BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add missing columns to existing table

ALTER TABLE public.social_calendars
ADD COLUMN IF NOT EXISTS niche TEXT;

ALTER TABLE public.social_calendars
ADD COLUMN IF NOT EXISTS days INTEGER;

ALTER TABLE public.social_calendars
ADD COLUMN IF NOT EXISTS start_date DATE;

ALTER TABLE public.social_calendars
ADD COLUMN IF NOT EXISTS posts JSONB
DEFAULT '[]'::jsonb;

ALTER TABLE public.social_calendars
ADD COLUMN IF NOT EXISTS history_hidden BOOLEAN
DEFAULT FALSE;

-- Support the previous database structure

DO $$
BEGIN

    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'social_calendars'
        AND column_name = 'topic'
    ) THEN

        EXECUTE 'UPDATE public.social_calendars
                 SET niche = topic
                 WHERE niche IS NULL';

        EXECUTE 'ALTER TABLE public.social_calendars
                 ALTER COLUMN topic DROP NOT NULL';

    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'social_calendars'
        AND column_name = 'duration'
    ) THEN

        EXECUTE 'UPDATE public.social_calendars
                 SET days = duration
                 WHERE days IS NULL';

        EXECUTE 'ALTER TABLE public.social_calendars
                 ALTER COLUMN duration DROP NOT NULL';

    END IF;

END $$;


-- Create saved posts table

CREATE TABLE IF NOT EXISTS public.social_saved_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id),
    post_key TEXT NOT NULL,
    post JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, post_key)
);


-- Enable security

ALTER TABLE public.social_calendars
ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.social_saved_posts
ENABLE ROW LEVEL SECURITY;


-- Calendar policy

DROP POLICY IF EXISTS "Manage own calendars"
ON public.social_calendars;

CREATE POLICY "Manage own calendars"
ON public.social_calendars
FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);


-- Saved posts policy

DROP POLICY IF EXISTS "Manage own saved posts"
ON public.social_saved_posts;

CREATE POLICY "Manage own saved posts"
ON public.social_saved_posts
FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);


-- Permissions

GRANT USAGE ON SCHEMA public
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.social_calendars
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.social_saved_posts
TO authenticated;


-- Indexes

CREATE INDEX IF NOT EXISTS social_calendar_user_idx
ON public.social_calendars(user_id);

CREATE INDEX IF NOT EXISTS social_saved_user_idx
ON public.social_saved_posts(user_id);


-- Refresh database schema cache

NOTIFY pgrst, 'reload schema';