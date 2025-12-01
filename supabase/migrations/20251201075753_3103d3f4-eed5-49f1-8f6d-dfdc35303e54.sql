-- Remove group type fields from groups table
ALTER TABLE public.groups 
DROP COLUMN IF EXISTS group_type,
DROP COLUMN IF EXISTS guest_name,
DROP COLUMN IF EXISTS guest_company,
DROP COLUMN IF EXISTS guest_industry;

-- Drop the group_type enum if it exists
DROP TYPE IF EXISTS group_type;

-- Create enum for event types
CREATE TYPE event_type AS ENUM ('regular', 'guest', 'family_site_visit');

-- Add event_type column to events table
ALTER TABLE public.events 
ADD COLUMN event_type event_type NOT NULL DEFAULT 'regular';

-- Add guest-specific fields to events (nullable since only used for guest type)
ALTER TABLE public.events
ADD COLUMN guest_name text,
ADD COLUMN guest_company text,
ADD COLUMN guest_industry text;