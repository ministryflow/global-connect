-- Add soft delete columns to person_groups table
ALTER TABLE public.person_groups 
ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS removed_at timestamp with time zone;

-- Add comment for documentation
COMMENT ON COLUMN public.person_groups.is_active IS 'Whether the person is currently an active member of the group';
COMMENT ON COLUMN public.person_groups.removed_at IS 'Timestamp when the person was removed from the group';