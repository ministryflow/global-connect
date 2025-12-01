-- Create function for updating updated_at if it doesn't exist
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create events table for group meetings and activities
CREATE TABLE public.events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  recurrence_pattern TEXT CHECK (recurrence_pattern IN ('never', 'daily', 'weekday', 'weekly', 'biweekly', 'monthly_weekday', 'monthly_date', 'yearly')) DEFAULT 'never',
  recurrence_end_date DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- Authenticated users can view events
CREATE POLICY "Authenticated users can view events"
ON public.events
FOR SELECT
USING (true);

-- Admins, leaders, and mentors can manage events
CREATE POLICY "Admins, leaders, and mentors can manage events"
ON public.events
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role) OR
  has_role(auth.uid(), 'mentor'::app_role)
);

-- Create index for better query performance
CREATE INDEX idx_events_group_id ON public.events(group_id);
CREATE INDEX idx_events_date ON public.events(event_date);

-- Create trigger for updated_at
CREATE TRIGGER update_events_updated_at
BEFORE UPDATE ON public.events
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();