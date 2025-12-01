import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Calendar, TrendingUp, Clock, BarChart3, UserCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area } from 'recharts';
import { format } from 'date-fns';

interface GroupOverviewStatsProps {
  groupId: string;
}

const COLORS = {
  male: '#3b82f6',
  female: '#ec4899',
  unassigned: '#6b7280',
};

const ATTENDANCE_COLORS = {
  present: '#10b981',
  absent: '#ef4444',
};

export const GroupOverviewStats = ({ groupId }: GroupOverviewStatsProps) => {
  // Fetch basic group stats
  const { data: stats } = useQuery({
    queryKey: ['group-overview-stats', groupId],
    queryFn: async () => {
      // Get member count and demographics - using the same query pattern as GroupDetail.tsx
      const { data: members, error: membersError } = await supabase
        .from('person_groups')
        .select(`
          *,
          people (
            id,
            first_name,
            last_name,
            gender,
            birthday,
            created_at
          )
        `)
        .eq('group_id', groupId)
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (membersError) {
        console.error('Members query error:', membersError);
        throw membersError;
      }

      // Get event count
      const { data: events, error: eventsError } = await supabase
        .from('events')
        .select('id, event_date')
        .eq('group_id', groupId);

      if (eventsError) throw eventsError;

      // Get attendance data for the last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: recentAttendance, error: attendanceError } = await supabase
        .from('attendance')
        .select(`
          id,
          status,
          events!inner (
            event_date,
            group_id
          )
        `)
        .eq('events.group_id', groupId)
        .gte('events.event_date', thirtyDaysAgo.toISOString().split('T')[0]);

      if (attendanceError) {
        console.error('Attendance query error:', attendanceError);
        throw attendanceError;
      }

      // Calculate demographics - only count members that have people data
      const demographics = members?.reduce((acc, member) => {
        if (member.people) {
          const gender = member.people.gender || 'unassigned';
          acc[gender] = (acc[gender] || 0) + 1;
        }
        return acc;
      }, {} as Record<string, number>) || {};

      // Calculate member counts - only count members with valid people data
      const validMembers = members?.filter(m => m.people) || [];
      const totalMembers = validMembers.length;

      // Calculate attendance rate
      const totalAttendanceRecords = recentAttendance?.length || 0;
      const presentRecords = recentAttendance?.filter(a => a.status === 'present').length || 0;
      const attendanceRate = totalAttendanceRecords > 0 ? (presentRecords / totalAttendanceRecords) * 100 : 0;

      // Calculate average meetings per month
      const eventsInLastMonth = events?.filter(e => {
        const eventDate = new Date(e.event_date);
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
        return eventDate >= oneMonthAgo;
      }).length || 0;

      // Calculate 90-day turnover (members who joined in the last 90 days vs total)
      const ninetyDaysAgo = new Date();
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
      
      const recentMembers = validMembers.filter(m => {
        const joinDate = new Date(m.created_at);
        return joinDate >= ninetyDaysAgo;
      }).length;
      
      const turnoverRate = totalMembers > 0 ? (recentMembers / totalMembers) * 100 : 0;

      console.log('Group Stats Debug:', {
        totalMembers,
        validMembers: validMembers.length,
        eventsInLastMonth,
        attendanceRate,
        turnoverRate,
        demographics,
        totalEvents: events?.length
      });

      return {
        totalMembers,
        averageGroupSize: totalMembers,
        eventsThisMonth: eventsInLastMonth,
        attendanceRate: Math.round(attendanceRate),
        turnoverRate: Math.round(turnoverRate),
        demographics,
        totalEvents: events?.length || 0,
      };
    },
    enabled: !!groupId,
  });

  // Fetch attendance over time data
  const { data: attendanceOverTime } = useQuery({
    queryKey: ['group-attendance-over-time', groupId],
    queryFn: async () => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: attendanceData, error } = await supabase
        .from('attendance')
        .select(`
          id,
          status,
          events!inner (
            event_date,
            group_id
          )
        `)
        .eq('events.group_id', groupId)
        .gte('events.event_date', thirtyDaysAgo.toISOString().split('T')[0])
        .order('events(event_date)', { ascending: true });

      if (error) throw error;

      // Group by date and calculate attendance percentage
      const attendanceByDate = attendanceData?.reduce((acc, record) => {
        const date = record.events.event_date;
        if (!acc[date]) {
          acc[date] = { present: 0, absent: 0, total: 0 };
        }
        acc[date][record.status === 'present' ? 'present' : 'absent']++;
        acc[date].total++;
        return acc;
      }, {} as Record<string, { present: number; absent: number; total: number }>) || {};

      return Object.entries(attendanceByDate).map(([date, data]) => ({
        date: format(new Date(date), 'MMM dd'),
        attendance: Math.round((data.present / data.total) * 100),
        present: data.present,
        absent: data.absent,
        total: data.total,
      }));
    },
    enabled: !!groupId,
  });

  // Fetch membership growth over time
  const { data: membershipGrowth } = useQuery({
    queryKey: ['group-membership-growth', groupId],
    queryFn: async () => {
      const { data: members, error } = await supabase
        .from('person_groups')
        .select(`
          created_at,
          people (
            id
          )
        `)
        .eq('group_id', groupId)
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Membership growth query error:', error);
        throw error;
      }

      // Group by month and calculate cumulative membership - only count valid members
      const validMembersWithDates = members?.filter(m => m.people && m.created_at) || [];
      const membershipByMonth = validMembersWithDates.reduce((acc, member) => {
        const monthKey = format(new Date(member.created_at), 'MMM yyyy');
        acc[monthKey] = (acc[monthKey] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Convert to cumulative data
      let cumulative = 0;
      return Object.entries(membershipByMonth).map(([month, count]) => {
        cumulative += count;
        return {
          month,
          members: cumulative,
        };
      });
    },
    enabled: !!groupId,
  });

  const demographicsData = stats?.demographics 
    ? Object.entries(stats.demographics).map(([gender, count]) => ({
        name: gender.charAt(0).toUpperCase() + gender.slice(1),
        value: count,
        color: COLORS[gender as keyof typeof COLORS] || COLORS.unassigned,
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Key Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalMembers || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Active group members
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average meetings per month</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.eventsThisMonth || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Last 30 days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">90 day turnover</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.turnoverRate || 0}%</div>
            <p className="text-xs text-muted-foreground mt-1">
              New members vs total
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Second Row of Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Other Unique Groups</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm">Average group size</span>
              <span className="font-semibold">{stats?.averageGroupSize || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Average meetings per month</span>
              <span className="font-semibold">{stats?.eventsThisMonth || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">90 day turnover</span>
              <span className="font-semibold">{stats?.turnoverRate || 0}%</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Demographics</CardTitle>
          </CardHeader>
          <CardContent>
            {demographicsData.length > 0 ? (
              <div className="space-y-2">
                <ResponsiveContainer width="100%" height={120}>
                  <PieChart>
                    <Pie
                      data={demographicsData}
                      cx="50%"
                      cy="50%"
                      innerRadius={25}
                      outerRadius={50}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {demographicsData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap gap-2 justify-center">
                  {demographicsData.map((entry, index) => (
                    <div key={index} className="flex items-center gap-1">
                      <div 
                        className="w-2 h-2 rounded-full" 
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-xs">{entry.value} {entry.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-8">
                <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No demographic data</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <p className="text-xs font-semibold text-muted-foreground">STATS OVER TIME</p>
          <div className="text-xs text-muted-foreground">Last 30 days</div>
          <div className="flex items-center gap-4 text-xs">
            <span>Month</span>
            <span>Week</span>
            <span>Day</span>
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Event Attendance Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-4 w-4" />
              Event Attendance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {attendanceOverTime && attendanceOverTime.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={attendanceOverTime}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                  />
                  <YAxis 
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                    domain={[0, 100]}
                  />
                  <Tooltip 
                    formatter={(value) => [`${value}%`, 'Attendance']}
                    labelFormatter={(label) => `Date: ${label}`}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="attendance" 
                    stroke="#3b82f6" 
                    fill="#3b82f6" 
                    fillOpacity={0.1}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-muted-foreground py-12">
                <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No attendance data</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Group Membership Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Group Membership
            </CardTitle>
          </CardHeader>
          <CardContent>
            {membershipGrowth && membershipGrowth.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={membershipGrowth}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="month" 
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                  />
                  <YAxis 
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                  />
                  <Tooltip 
                    formatter={(value) => [value, 'Members']}
                    labelFormatter={(label) => `Month: ${label}`}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="members" 
                    stroke="#10b981" 
                    strokeWidth={2}
                    dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-muted-foreground py-12">
                <BarChart3 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No membership data</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};