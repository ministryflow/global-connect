-- Create enum for group types
CREATE TYPE group_type AS ENUM ('regular', 'guest', 'family_site_visit');

-- Add group_type column to groups table
ALTER TABLE public.groups 
ADD COLUMN group_type group_type NOT NULL DEFAULT 'regular';

-- Add guest-specific fields (nullable since only used for guest type)
ALTER TABLE public.groups
ADD COLUMN guest_name text,
ADD COLUMN guest_company text,
ADD COLUMN guest_industry text;