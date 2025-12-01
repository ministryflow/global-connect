import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DashboardFilters } from './DashboardFilters';
import { DashboardWidget } from './DashboardWidget';
import { Building2, Users, Baby, UserCog, Calendar, TrendingUp, UserPlus, GraduationCap, Heart } from 'lucide-react';
import { format } from 'date-fns';
import { usePermissions } from '@/hooks/usePermissions';

interface DashboardStatsProps {
  filters: DashboardFilters;
}

export const DashboardStats = ({ filters }: DashboardStatsProps) => {
  const { data: permissions } = usePermissions();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-stats', filters, permissions?.allowedGroups, permissions?.allowedSites, permissions?.allowedCountries],
    queryFn: async () => {
      if (!permissions) return null;

      const startDate = filters.startDate ? format(filters.startDate, 'yyyy-MM-dd') : null;
      const endDate = filters.endDate ? format(filters.endDate, 'yyyy-MM-dd') : null;

      // Build base queries with filters and permissions
      let groupsQuery = supabase.from('groups').select('*, sites!inner(country_id)');
      let peopleQuery = supabase.from('person_groups').select(`
        *,
        people!inner (id, gender, is_child),
        groups!inner (
          id,
          sites!inner (country_id)
        )
      `).eq('is_active', true);

      // Apply permission filters
      if (!permissions.isMasterAdmin) {
        if (permissions.allowedGroups.length > 0) {
          groupsQuery = groupsQuery.in('id', permissions.allowedGroups);
          peopleQuery = peopleQuery.in('groups.id', permissions.allowedGroups);
        } else {
          // No groups allowed - return empty stats
          return {
            totalGroups: 0,
            totalPeople: 0,
            mentors: 0,
            students: 0,
            newApplications: 0,
            totalEvents: 0,
            attendanceRate: 0,
            retentionRate: 0,
            demographics: {},
          };
        }
      }
      
      let eventsQuery = supabase.from('events').select(`
        *,
        groups!inner (
          id,
          sites!inner (country_id)
        )
      `);

      let applicationsQuery = supabase.from('applications').select(`
        *,
        sites!inner (country_id)
      `);

      let attendanceQuery = supabase.from('attendance').select(`
        *,
        events!inner (
          event_date,
          groups!inner (
            id,
            sites!inner (country_id)
          )
        )
      `);

      // Apply permission filters to events, applications, and attendance
      if (!permissions.isMasterAdmin) {
        if (permissions.allowedGroups.length > 0) {
          eventsQuery = eventsQuery.in('groups.id', permissions.allowedGroups);
          attendanceQuery = attendanceQuery.in('events.groups.id', permissions.allowedGroups);
        }
        if (permissions.allowedSites.length > 0) {
          applicationsQuery = applicationsQuery.in('sites.id', permissions.allowedSites);
        }
      }

      // Apply country filter
      if (filters.countryId) {
        groupsQuery = groupsQuery.eq('sites.country_id', filters.countryId);
        peopleQuery = peopleQuery.eq('groups.sites.country_id', filters.countryId);
        eventsQuery = eventsQuery.eq('groups.sites.country_id', filters.countryId);
        applicationsQuery = applicationsQuery.eq('sites.country_id', filters.countryId);
        attendanceQuery = attendanceQuery.eq('events.groups.sites.country_id', filters.countryId);
      }

      // Apply site filter
      if (filters.siteId) {
        groupsQuery = groupsQuery.eq('site_id', filters.siteId);
        peopleQuery = peopleQuery.eq('groups.site_id', filters.siteId);
        eventsQuery = eventsQuery.eq('groups.site_id', filters.siteId);
        applicationsQuery = applicationsQuery.eq('site_id', filters.siteId);
        attendanceQuery = attendanceQuery.eq('events.groups.site_id', filters.siteId);
      }

      // Apply date filters
      if (startDate) {
        eventsQuery = eventsQuery.gte('event_date', startDate);
        applicationsQuery = applicationsQuery.gte('created_at', startDate);
        attendanceQuery = attendanceQuery.gte('events.event_date', startDate);
      }

      if (endDate) {
        eventsQuery = eventsQuery.lte('event_date', endDate);
        applicationsQuery = applicationsQuery.lte('created_at', endDate);
        attendanceQuery = attendanceQuery.lte('events.event_date', endDate);
      }

      // Execute all queries
      const [
        groupsResult,
        peopleResult,
        eventsResult,
        applicationsResult,
        attendanceResult
      ] = await Promise.all([
        groupsQuery,
        peopleQuery,
        eventsQuery,
        applicationsQuery,
        attendanceQuery
      ]);

      if (groupsResult.error) throw groupsResult.error;
      if (peopleResult.error) throw peopleResult.error;
      if (eventsResult.error) throw eventsResult.error;
      if (applicationsResult.error) throw applicationsResult.error;
      if (attendanceResult.error) throw attendanceResult.error;

      const groups = groupsResult.data || [];
      const people = peopleResult.data || [];
      const events = eventsResult.data || [];
      const applications = applicationsResult.data || [];
      const attendance = attendanceResult.data || [];

      // Calculate demographics
      const demographics = people.reduce((acc, person) => {
        if (person.people) {
          const gender = person.people.gender || 'unassigned';
          acc[gender] = (acc[gender] || 0) + 1;
        }
        return acc;
      }, {} as Record<string, number>);

      // Calculate mentors and students
      const mentors = people.filter(p => p.people && !p.people.is_child).length;
      const students = people.filter(p => p.people && p.people.is_child).length;

      // Calculate student retention rate
      // Build query for ALL students who have ever been in groups (no date filters)
      let allStudentsQuery = supabase
        .from('person_groups')
        .select(`
          *,
          people!inner (id, is_child),
          groups!inner (
            id,
            sites!inner (country_id)
          )
        `)
        .eq('people.is_child', true);

      // Apply only country and site filters (NO date filters for retention)
      if (filters.countryId) {
        allStudentsQuery = allStudentsQuery.eq('groups.sites.country_id', filters.countryId);
      }
      if (filters.siteId) {
        allStudentsQuery = allStudentsQuery.eq('groups.site_id', filters.siteId);
      }

      const allStudentsResult = await allStudentsQuery;
      if (allStudentsResult.error) throw allStudentsResult.error;
      
      const allStudents = allStudentsResult.data || [];
      const totalStudentsEver = allStudents.length;
      const activeStudents = allStudents.filter(p => p.is_active).length;
      const retentionRate = totalStudentsEver > 0 ? Math.round((activeStudents / totalStudentsEver) * 100) : 0;

      // Calculate attendance rate
      const totalAttendance = attendance.length;
      const presentAttendance = attendance.filter(a => a.status === 'present').length;
      const attendanceRate = totalAttendance > 0 ? Math.round((presentAttendance / totalAttendance) * 100) : 0;

      return {
        totalGroups: groups.length,
        totalPeople: people.length,
        mentors,
        students,
        newApplications: applications.length,
        totalEvents: events.length,
        attendanceRate,
        retentionRate,
        demographics,
      };
    },
    enabled: !!permissions,
  });

  const widgets = [
    {
      title: 'Total Groups',
      value: stats?.totalGroups || 0,
      icon: Building2,
      iconColor: 'text-blue-600',
      subtitle: 'Active groups'
    },
    {
      title: 'People in Groups',
      value: stats?.totalPeople || 0,
      icon: Users,
      iconColor: 'text-green-600',
      subtitle: 'Total participants'
    },
    {
      title: 'New Applications',
      value: stats?.newApplications || 0,
      icon: UserPlus,
      iconColor: 'text-purple-600',
      subtitle: filters.startDate ? 'In selected period' : 'All time'
    },
    {
      title: 'New Mentors',
      value: stats?.mentors || 0,
      icon: UserCog,
      iconColor: 'text-indigo-600',
      subtitle: 'Adult participants'
    },
    {
      title: 'New Students',
      value: stats?.students || 0,
      icon: GraduationCap,
      iconColor: 'text-pink-600',
      subtitle: 'Child participants'
    },
    {
      title: 'Events',
      value: stats?.totalEvents || 0,
      icon: Calendar,
      iconColor: 'text-orange-600',
      subtitle: filters.startDate ? 'In selected period' : 'All time'
    },
    {
      title: 'Attendance Rate',
      value: `${stats?.attendanceRate || 0}%`,
      icon: TrendingUp,
      iconColor: 'text-emerald-600',
      subtitle: 'Overall attendance'
    },
    {
      title: 'Student Retention',
      value: `${stats?.retentionRate ?? 0}%`,
      icon: Heart,
      iconColor: 'text-rose-600',
      subtitle: 'Students staying active'
    }
  ];

  return (
    <div className="grid gap-4 grid-cols-2 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
      {widgets.map((widget) => (
        <DashboardWidget
          key={widget.title}
          title={widget.title}
          value={widget.value}
          subtitle={widget.subtitle}
          icon={widget.icon}
          iconColor={widget.iconColor}
          isLoading={isLoading}
        />
      ))}
    </div>
  );
};