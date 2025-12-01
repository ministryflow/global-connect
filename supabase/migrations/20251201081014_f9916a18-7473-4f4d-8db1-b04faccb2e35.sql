-- Add timezone column to groups table
ALTER TABLE public.groups 
ADD COLUMN timezone text NOT NULL DEFAULT 'America/New_York';

-- Add comment to document the column
COMMENT ON COLUMN public.groups.timezone IS 'IANA timezone identifier for the group location';