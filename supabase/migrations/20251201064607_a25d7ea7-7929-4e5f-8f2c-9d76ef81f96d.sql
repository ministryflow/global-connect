-- Create countries table
CREATE TABLE public.countries (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT UNIQUE, -- Optional: ISO country code
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on countries
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;

-- RLS policies for countries
CREATE POLICY "Authenticated users can view countries"
ON public.countries FOR SELECT
USING (true);

CREATE POLICY "Master admins and country leaders can manage countries"
ON public.countries FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR 
  has_role(auth.uid(), 'country_leader'::app_role)
);

-- Add country_id to sites table
ALTER TABLE public.sites 
ADD COLUMN country_id UUID REFERENCES public.countries(id) ON DELETE SET NULL;

-- Create index for better query performance
CREATE INDEX idx_sites_country_id ON public.sites(country_id);

-- Create trigger for updating countries updated_at
CREATE TRIGGER update_countries_updated_at
BEFORE UPDATE ON public.countries
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();