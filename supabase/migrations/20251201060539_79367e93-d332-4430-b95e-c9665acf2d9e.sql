-- 1. Create households table
CREATE TABLE public.households (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on households
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;

-- RLS Policies for households
CREATE POLICY "Authenticated users can view households"
ON public.households
FOR SELECT
USING (true);

CREATE POLICY "Admins, leaders, and mentors can manage households"
ON public.households
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role) OR
  has_role(auth.uid(), 'mentor'::app_role)
);

-- 2. Rename kid_status enum to person_status
ALTER TYPE kid_status RENAME TO person_status;

-- 3. Create group_membership_role enum
CREATE TYPE group_membership_role AS ENUM ('member', 'leader');

-- 4. Create unified people table
CREATE TABLE public.people (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  is_child BOOLEAN NOT NULL DEFAULT false,
  birthday DATE,
  phone TEXT,
  email TEXT,
  address TEXT,
  photo_url TEXT,
  notes TEXT,
  status person_status NOT NULL DEFAULT 'active',
  photo_consent BOOLEAN DEFAULT false,
  agreement_consent BOOLEAN DEFAULT false,
  observation_consent BOOLEAN DEFAULT false,
  household_id UUID REFERENCES public.households(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on people
ALTER TABLE public.people ENABLE ROW LEVEL SECURITY;

-- RLS Policies for people
CREATE POLICY "Authenticated users can view people"
ON public.people
FOR SELECT
USING (true);

CREATE POLICY "Admins, leaders, and mentors can manage people"
ON public.people
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role) OR
  has_role(auth.uid(), 'mentor'::app_role)
);

-- 5. Create person_groups junction table
CREATE TABLE public.person_groups (
  person_id UUID NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  role group_membership_role NOT NULL DEFAULT 'member',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  PRIMARY KEY (person_id, group_id)
);

-- Enable RLS on person_groups
ALTER TABLE public.person_groups ENABLE ROW LEVEL SECURITY;

-- RLS Policies for person_groups
CREATE POLICY "Authenticated users can view person_groups"
ON public.person_groups
FOR SELECT
USING (true);

CREATE POLICY "Admins, leaders, and mentors can manage person_groups"
ON public.person_groups
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role) OR
  has_role(auth.uid(), 'mentor'::app_role)
);

-- 6. Add updated_at triggers
CREATE TRIGGER update_households_updated_at
BEFORE UPDATE ON public.households
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER update_people_updated_at
BEFORE UPDATE ON public.people
FOR EACH ROW
EXECUTE FUNCTION public.handle_updated_at();