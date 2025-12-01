-- Create group_notes table for tracking notes on groups
CREATE TABLE public.group_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.group_notes ENABLE ROW LEVEL SECURITY;

-- Authenticated users can view group notes
CREATE POLICY "Authenticated users can view group notes"
ON public.group_notes
FOR SELECT
USING (true);

-- Admins, leaders, and mentors can manage group notes
CREATE POLICY "Admins, leaders, and mentors can manage group notes"
ON public.group_notes
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role) OR
  has_role(auth.uid(), 'mentor'::app_role)
);

-- Create index for better query performance
CREATE INDEX idx_group_notes_group_id ON public.group_notes(group_id);

-- Create trigger for updated_at
CREATE TRIGGER update_group_notes_updated_at
BEFORE UPDATE ON public.group_notes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();