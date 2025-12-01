-- Create resources table
CREATE TABLE public.resources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  description TEXT,
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;

-- Users can view resources based on group access
CREATE POLICY "Users can view resources based on group access"
  ON public.resources
  FOR SELECT
  USING (user_has_group_access(auth.uid(), group_id));

-- Admins and leaders can manage resources
CREATE POLICY "Admins and leaders can manage resources"
  ON public.resources
  FOR ALL
  USING (
    has_role(auth.uid(), 'master_admin'::app_role) OR
    has_role(auth.uid(), 'country_leader'::app_role) OR
    has_role(auth.uid(), 'site_leader'::app_role) OR
    EXISTS (
      SELECT 1 FROM person_groups pg
      JOIN people p ON pg.person_id = p.id
      WHERE pg.group_id = resources.group_id
        AND p.user_id = auth.uid()
        AND pg.role = 'leader'
    )
  );

-- Trigger for updated_at
CREATE TRIGGER update_resources_updated_at
  BEFORE UPDATE ON public.resources
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();