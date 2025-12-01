-- Add is_open column to groups table to track if group is accepting new members
ALTER TABLE public.groups
ADD COLUMN is_open boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.groups.is_open IS 'Whether the group is open to accepting new members';