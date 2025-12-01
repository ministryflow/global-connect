import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface UserPermissions {
  role: string | null;
  isMasterAdmin: boolean;
  isCountryLeader: boolean;
  isSiteLeader: boolean;
  isGroupMember: boolean;
  allowedCountries: string[];
  allowedSites: string[];
  allowedGroups: string[];
}

export const usePermissions = () => {
  const { user } = useAuth();

  return useQuery({
    queryKey: ['user-permissions', user?.id],
    queryFn: async (): Promise<UserPermissions> => {
      if (!user) {
        return {
          role: null,
          isMasterAdmin: false,
          isCountryLeader: false,
          isSiteLeader: false,
          isGroupMember: false,
          allowedCountries: [],
          allowedSites: [],
          allowedGroups: [],
        };
      }

      // Get user role
      const { data: roleData, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();

      if (roleError) throw roleError;

      const role = roleData?.role || null;
      const isMasterAdmin = role === 'master_admin';
      const isCountryLeader = role === 'country_leader';
      const isSiteLeader = role === 'site_leader';
      const isGroupMember = role === 'mentor';

      let allowedCountries: string[] = [];
      let allowedSites: string[] = [];
      let allowedGroups: string[] = [];

      // Master admin has access to everything
      if (isMasterAdmin) {
        // Get all countries, sites, and groups
        const [countriesRes, sitesRes, groupsRes] = await Promise.all([
          supabase.from('countries').select('id'),
          supabase.from('sites').select('id'),
          supabase.from('groups').select('id'),
        ]);

        allowedCountries = countriesRes.data?.map(c => c.id) || [];
        allowedSites = sitesRes.data?.map(s => s.id) || [];
        allowedGroups = groupsRes.data?.map(g => g.id) || [];
      } else if (isCountryLeader) {
        // Get assigned countries
        const { data: userCountries } = await supabase
          .from('user_countries')
          .select('country_id')
          .eq('user_id', user.id);

        allowedCountries = userCountries?.map(uc => uc.country_id) || [];

        // Get all sites in those countries
        if (allowedCountries.length > 0) {
          const { data: sites } = await supabase
            .from('sites')
            .select('id')
            .in('country_id', allowedCountries);

          allowedSites = sites?.map(s => s.id) || [];

          // Get all groups in those sites
          if (allowedSites.length > 0) {
            const { data: groups } = await supabase
              .from('groups')
              .select('id')
              .in('site_id', allowedSites);

            allowedGroups = groups?.map(g => g.id) || [];
          }
        }
      } else if (isSiteLeader) {
        // Get assigned sites
        const { data: userSites } = await supabase
          .from('user_sites')
          .select('site_id')
          .eq('user_id', user.id);

        allowedSites = userSites?.map(us => us.site_id) || [];

        // Get countries for those sites
        if (allowedSites.length > 0) {
          const { data: sites } = await supabase
            .from('sites')
            .select('country_id')
            .in('id', allowedSites);

          allowedCountries = [...new Set(sites?.map(s => s.country_id) || [])];

          // Get all groups in those sites
          const { data: groups } = await supabase
            .from('groups')
            .select('id')
            .in('site_id', allowedSites);

          allowedGroups = groups?.map(g => g.id) || [];
        }
      } else if (isGroupMember) {
        // Get person record for this user
        const { data: person } = await supabase
          .from('people')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (person) {
          // Get groups where this person is a member
          const { data: personGroups } = await supabase
            .from('person_groups')
            .select('group_id')
            .eq('person_id', person.id)
            .eq('is_active', true);

          allowedGroups = personGroups?.map(pg => pg.group_id) || [];

          // Get sites for those groups
          if (allowedGroups.length > 0) {
            const { data: groups } = await supabase
              .from('groups')
              .select('site_id')
              .in('id', allowedGroups);

            allowedSites = [...new Set(groups?.map(g => g.site_id) || [])];

            // Get countries for those sites
            if (allowedSites.length > 0) {
              const { data: sites } = await supabase
                .from('sites')
                .select('country_id')
                .in('id', allowedSites);

              allowedCountries = [...new Set(sites?.map(s => s.country_id) || [])];
            }
          }
        }
      }

      return {
        role,
        isMasterAdmin,
        isCountryLeader,
        isSiteLeader,
        isGroupMember,
        allowedCountries,
        allowedSites,
        allowedGroups,
      };
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
};