-- Create applications table for parent submissions
CREATE TABLE public.applications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Primary parent info
  parent_first_name TEXT NOT NULL,
  parent_last_name TEXT NOT NULL,
  parent_email TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  parent_address TEXT,
  
  -- Spouse info (optional)
  spouse_first_name TEXT,
  spouse_last_name TEXT,
  spouse_email TEXT,
  spouse_phone TEXT,
  
  -- Site selection
  site_id UUID REFERENCES public.sites(id) ON DELETE SET NULL,
  
  -- Status tracking
  status TEXT NOT NULL DEFAULT 'pending',
  language TEXT NOT NULL DEFAULT 'en',
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT
);

-- Create application_children table
CREATE TABLE public.application_children (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  application_id UUID NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  
  -- Child info
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  birthday DATE NOT NULL,
  grade TEXT NOT NULL,
  
  -- Church info
  is_part_of_church BOOLEAN NOT NULL DEFAULT false,
  church_name TEXT,
  
  -- Guardian info
  guardian_name TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  guardian_email TEXT,
  
  -- File uploads
  photo_url TEXT,
  observation_consent_url TEXT,
  agreement_consent_url TEXT,
  photo_consent_url TEXT,
  
  -- Consent flags
  observation_consent_signed BOOLEAN NOT NULL DEFAULT false,
  agreement_consent_signed BOOLEAN NOT NULL DEFAULT false,
  photo_consent_signed BOOLEAN NOT NULL DEFAULT false,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_children ENABLE ROW LEVEL SECURITY;

-- Public can insert their own applications
CREATE POLICY "Anyone can submit applications"
  ON public.applications
  FOR INSERT
  WITH CHECK (true);

-- Public can insert children for their applications
CREATE POLICY "Anyone can submit application children"
  ON public.application_children
  FOR INSERT
  WITH CHECK (true);

-- Admins and leaders can view and manage applications
CREATE POLICY "Admins and leaders can view applications"
  ON public.applications
  FOR SELECT
  USING (
    has_role(auth.uid(), 'master_admin'::app_role) OR
    has_role(auth.uid(), 'country_leader'::app_role) OR
    has_role(auth.uid(), 'site_leader'::app_role)
  );

CREATE POLICY "Admins and leaders can update applications"
  ON public.applications
  FOR UPDATE
  USING (
    has_role(auth.uid(), 'master_admin'::app_role) OR
    has_role(auth.uid(), 'country_leader'::app_role) OR
    has_role(auth.uid(), 'site_leader'::app_role)
  );

CREATE POLICY "Admins and leaders can view application children"
  ON public.application_children
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.applications
      WHERE id = application_children.application_id
      AND (
        has_role(auth.uid(), 'master_admin'::app_role) OR
        has_role(auth.uid(), 'country_leader'::app_role) OR
        has_role(auth.uid(), 'site_leader'::app_role)
      )
    )
  );

-- Create storage bucket for application files
INSERT INTO storage.buckets (id, name, public)
VALUES ('application-files', 'application-files', true)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for application files
CREATE POLICY "Anyone can upload application files"
  ON storage.objects
  FOR INSERT
  WITH CHECK (bucket_id = 'application-files');

CREATE POLICY "Application files are publicly accessible"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'application-files');

CREATE POLICY "Admins can delete application files"
  ON storage.objects
  FOR DELETE
  USING (
    bucket_id = 'application-files' AND
    (
      has_role(auth.uid(), 'master_admin'::app_role) OR
      has_role(auth.uid(), 'country_leader'::app_role) OR
      has_role(auth.uid(), 'site_leader'::app_role)
    )
  );

-- Trigger for updated_at
CREATE TRIGGER update_applications_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_application_children_updated_at
  BEFORE UPDATE ON public.application_children
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();