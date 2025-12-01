-- Create user_sites table to replace mentors
CREATE TABLE public.user_sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, site_id)
);

-- Enable RLS on user_sites
ALTER TABLE public.user_sites ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_sites
CREATE POLICY "Authenticated users can view user sites"
ON public.user_sites
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Master admins and leaders can manage user sites"
ON public.user_sites
FOR ALL
TO authenticated
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR 
  has_role(auth.uid(), 'country_leader'::app_role) OR 
  has_role(auth.uid(), 'site_leader'::app_role)
);

-- Add trigger for updated_at
CREATE TRIGGER update_user_sites_updated_at
BEFORE UPDATE ON public.user_sites
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

-- Migrate data from mentors to user_sites
INSERT INTO public.user_sites (user_id, site_id, phone, created_at, updated_at)
SELECT user_id, site_id, phone, created_at, updated_at
FROM public.mentors;

-- Update groups table to reference users directly - step 1: drop constraint
ALTER TABLE public.groups 
  DROP CONSTRAINT IF EXISTS groups_mentor_id_fkey;

-- Update groups table to reference users directly - step 2: rename column
ALTER TABLE public.groups 
  RENAME COLUMN mentor_id TO assigned_user_id;

-- Update groups table to reference users directly - step 3: add new constraint
ALTER TABLE public.groups
  ADD CONSTRAINT groups_assigned_user_id_fkey 
  FOREIGN KEY (assigned_user_id) 
  REFERENCES public.profiles(id) 
  ON DELETE SET NULL;

-- Drop the mentors table
DROP TABLE public.mentors;