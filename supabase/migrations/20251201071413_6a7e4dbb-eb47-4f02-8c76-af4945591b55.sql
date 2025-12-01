-- Create user_countries junction table for assigning countries to users
CREATE TABLE public.user_countries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  country_id UUID NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, country_id)
);

-- Enable RLS
ALTER TABLE public.user_countries ENABLE ROW LEVEL SECURITY;

-- Authenticated users can view user countries
CREATE POLICY "Authenticated users can view user countries"
ON public.user_countries
FOR SELECT
USING (true);

-- Master admins and country leaders can manage user countries
CREATE POLICY "Master admins and country leaders can manage user countries"
ON public.user_countries
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role)
);

-- Create indexes for better query performance
CREATE INDEX idx_user_countries_user_id ON public.user_countries(user_id);
CREATE INDEX idx_user_countries_country_id ON public.user_countries(country_id);

-- Create trigger for updated_at
CREATE TRIGGER update_user_countries_updated_at
BEFORE UPDATE ON public.user_countries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();