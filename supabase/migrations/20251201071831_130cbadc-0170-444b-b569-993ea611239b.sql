-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Authenticated users can view groups" ON public.groups;
DROP POLICY IF EXISTS "Authenticated users can view people" ON public.people;
DROP POLICY IF EXISTS "Authenticated users can view person_groups" ON public.person_groups;
DROP POLICY IF EXISTS "Authenticated users can view events" ON public.events;
DROP POLICY IF EXISTS "Authenticated users can view group notes" ON public.group_notes;
DROP POLICY IF EXISTS "Admins and leaders can manage groups" ON public.groups;
DROP POLICY IF EXISTS "Admins, leaders, and mentors can manage people" ON public.people;
DROP POLICY IF EXISTS "Admins, leaders, and mentors can manage person_groups" ON public.person_groups;
DROP POLICY IF EXISTS "Admins, leaders, and mentors can manage events" ON public.events;
DROP POLICY IF EXISTS "Admins, leaders, and mentors can manage group notes" ON public.group_notes;

-- Create function to check if user has access to a site
CREATE OR REPLACE FUNCTION public.user_has_site_access(_user_id uuid, _site_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Master admins have access to all sites
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'master_admin'
  )
  OR
  -- Country leaders have access to sites in their assigned countries
  EXISTS (
    SELECT 1 
    FROM public.sites s
    JOIN public.user_countries uc ON s.country_id = uc.country_id
    WHERE s.id = _site_id AND uc.user_id = _user_id
  )
  OR
  -- Site leaders have access to their assigned sites
  EXISTS (
    SELECT 1 FROM public.user_sites WHERE user_id = _user_id AND site_id = _site_id
  );
$$;

-- Create function to check if user has access to a group
CREATE OR REPLACE FUNCTION public.user_has_group_access(_user_id uuid, _group_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Master admins have access to all groups
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'master_admin'
  )
  OR
  -- Country leaders have access to groups in sites within their assigned countries
  EXISTS (
    SELECT 1 
    FROM public.groups g
    JOIN public.sites s ON g.site_id = s.id
    JOIN public.user_countries uc ON s.country_id = uc.country_id
    WHERE g.id = _group_id AND uc.user_id = _user_id
  )
  OR
  -- Site leaders have access to groups in their assigned sites
  EXISTS (
    SELECT 1
    FROM public.groups g
    JOIN public.user_sites us ON g.site_id = us.site_id
    WHERE g.id = _group_id AND us.user_id = _user_id
  )
  OR
  -- Group leaders have access to groups where they are leaders
  EXISTS (
    SELECT 1
    FROM public.person_groups pg
    JOIN public.people p ON pg.person_id = p.id
    WHERE pg.group_id = _group_id 
      AND p.user_id = _user_id 
      AND pg.role = 'leader'
  );
$$;

-- Groups: Country leaders see groups in their countries, site leaders see groups in their sites, group leaders see their groups
CREATE POLICY "Users can view groups based on their role and assignments"
ON public.groups
FOR SELECT
USING (
  public.user_has_group_access(auth.uid(), id)
);

-- Admins and leaders can manage groups (master admin, country leader, site leader)
CREATE POLICY "Admins and leaders can manage groups"
ON public.groups
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role)
);

-- People: Users can view people in groups they have access to
CREATE POLICY "Users can view people based on group access"
ON public.people
FOR SELECT
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  EXISTS (
    SELECT 1
    FROM public.person_groups pg
    WHERE pg.person_id = people.id
      AND public.user_has_group_access(auth.uid(), pg.group_id)
  )
);

-- Admins, leaders can manage people
CREATE POLICY "Admins and leaders can manage people"
ON public.people
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role)
);

-- Person Groups: Users can view memberships in groups they have access to
CREATE POLICY "Users can view person_groups based on group access"
ON public.person_groups
FOR SELECT
USING (
  public.user_has_group_access(auth.uid(), group_id)
);

-- Admins and leaders can manage person_groups
CREATE POLICY "Admins and leaders can manage person_groups"
ON public.person_groups
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role)
);

-- Events: Users can view events in groups they have access to
CREATE POLICY "Users can view events based on group access"
ON public.events
FOR SELECT
USING (
  public.user_has_group_access(auth.uid(), group_id)
);

-- Admins and leaders can manage events
CREATE POLICY "Admins and leaders can manage events"
ON public.events
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role)
);

-- Group Notes: Users can view notes in groups they have access to
CREATE POLICY "Users can view group notes based on group access"
ON public.group_notes
FOR SELECT
USING (
  public.user_has_group_access(auth.uid(), group_id)
);

-- Admins and leaders can manage group notes
CREATE POLICY "Admins and leaders can manage group notes"
ON public.group_notes
FOR ALL
USING (
  has_role(auth.uid(), 'master_admin'::app_role) OR
  has_role(auth.uid(), 'country_leader'::app_role) OR
  has_role(auth.uid(), 'site_leader'::app_role)
);