-- Create enum for user roles
CREATE TYPE public.app_role AS ENUM ('master_admin', 'country_leader', 'site_leader', 'mentor');

-- Create enum for kid status
CREATE TYPE public.kid_status AS ENUM ('active', 'inactive', 'former');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Create user_roles table for role management
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  UNIQUE(user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Function to check if user has a specific role
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Create sites table
CREATE TABLE public.sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  address TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;

-- Create mentors table
CREATE TABLE public.mentors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  site_id UUID REFERENCES public.sites(id) ON DELETE CASCADE NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(user_id, site_id)
);

ALTER TABLE public.mentors ENABLE ROW LEVEL SECURITY;

-- Create groups table
CREATE TABLE public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID REFERENCES public.sites(id) ON DELETE CASCADE NOT NULL,
  mentor_id UUID REFERENCES public.mentors(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  grade_level TEXT NOT NULL,
  meeting_days TEXT NOT NULL,
  meeting_time TIME NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

-- Create guardians table
CREATE TABLE public.guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID REFERENCES public.sites(id) ON DELETE CASCADE NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  relationship TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.guardians ENABLE ROW LEVEL SECURITY;

-- Create kids table
CREATE TABLE public.kids (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID REFERENCES public.sites(id) ON DELETE CASCADE NOT NULL,
  group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  birthday DATE NOT NULL,
  photo_url TEXT,
  status kid_status DEFAULT 'active' NOT NULL,
  observation_consent BOOLEAN DEFAULT false,
  agreement_consent BOOLEAN DEFAULT false,
  photo_consent BOOLEAN DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.kids ENABLE ROW LEVEL SECURITY;

-- Create junction table for kids and guardians (many-to-many)
CREATE TABLE public.kid_guardians (
  kid_id UUID REFERENCES public.kids(id) ON DELETE CASCADE NOT NULL,
  guardian_id UUID REFERENCES public.guardians(id) ON DELETE CASCADE NOT NULL,
  PRIMARY KEY (kid_id, guardian_id)
);

ALTER TABLE public.kid_guardians ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id);

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Master admins can manage all roles"
  ON public.user_roles FOR ALL
  USING (public.has_role(auth.uid(), 'master_admin'));

-- RLS Policies for sites
CREATE POLICY "Authenticated users can view sites"
  ON public.sites FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Master admins and country leaders can manage sites"
  ON public.sites FOR ALL
  USING (
    public.has_role(auth.uid(), 'master_admin') OR 
    public.has_role(auth.uid(), 'country_leader')
  );

-- RLS Policies for mentors
CREATE POLICY "Authenticated users can view mentors"
  ON public.mentors FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins and leaders can manage mentors"
  ON public.mentors FOR ALL
  USING (
    public.has_role(auth.uid(), 'master_admin') OR 
    public.has_role(auth.uid(), 'country_leader') OR
    public.has_role(auth.uid(), 'site_leader')
  );

-- RLS Policies for groups
CREATE POLICY "Authenticated users can view groups"
  ON public.groups FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins and leaders can manage groups"
  ON public.groups FOR ALL
  USING (
    public.has_role(auth.uid(), 'master_admin') OR 
    public.has_role(auth.uid(), 'country_leader') OR
    public.has_role(auth.uid(), 'site_leader')
  );

-- RLS Policies for guardians
CREATE POLICY "Authenticated users can view guardians"
  ON public.guardians FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins, leaders, and mentors can manage guardians"
  ON public.guardians FOR ALL
  USING (
    public.has_role(auth.uid(), 'master_admin') OR 
    public.has_role(auth.uid(), 'country_leader') OR
    public.has_role(auth.uid(), 'site_leader') OR
    public.has_role(auth.uid(), 'mentor')
  );

-- RLS Policies for kids
CREATE POLICY "Authenticated users can view kids"
  ON public.kids FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins, leaders, and mentors can manage kids"
  ON public.kids FOR ALL
  USING (
    public.has_role(auth.uid(), 'master_admin') OR 
    public.has_role(auth.uid(), 'country_leader') OR
    public.has_role(auth.uid(), 'site_leader') OR
    public.has_role(auth.uid(), 'mentor')
  );

-- RLS Policies for kid_guardians
CREATE POLICY "Authenticated users can view kid-guardian relationships"
  ON public.kid_guardians FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins, leaders, and mentors can manage kid-guardian relationships"
  ON public.kid_guardians FOR ALL
  USING (
    public.has_role(auth.uid(), 'master_admin') OR 
    public.has_role(auth.uid(), 'country_leader') OR
    public.has_role(auth.uid(), 'site_leader') OR
    public.has_role(auth.uid(), 'mentor')
  );

-- Create function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'full_name', 'User'),
    new.email
  );
  RETURN new;
END;
$$;

-- Trigger to create profile on user signup
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Add updated_at triggers to all tables
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.sites
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.mentors
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.groups
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.guardians
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.kids
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();