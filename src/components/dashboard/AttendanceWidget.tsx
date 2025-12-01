import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DashboardFilters } from './DashboardFilters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area } from 'recharts';
import { TrendingUp } from 'lucide-react';
import { format, subDays, eachDayOfInterval } from 'date-fns';

interface AttendanceWidgetProps {
  filters: DashboardFilters;
}

export const AttendanceWidget = ({ filters }: AttendanceWidgetProps) => {
  const { data: attendanceData, isLoading } = useQuery({
    queryKey: ['attendance-trends', filters],
    queryFn: async () => {
      // Default to last 30 days if no date filter
      const endDate = filters.endDate || new Date();
      const startDate = filters.startDate || subDays(endDate, 29);

      let query = supabase.from('attendance').select(`
        *,
        events!inner (
          event_date,
          groups!inner (
            id,
            name,
            site_id,
            sites!inner (country_id)
          )
        )
      `);

      // Apply filters
      if (filters.countryId) {
        query = query.eq('events.groups.sites.country_id', filters.countryId);
      }
      if (filters.siteId) {
        query = query.eq('events.groups.site_id', filters.siteId);
      }

      // Apply date range
      query = query
        .gte('events.event_date', format(startDate, 'yyyy-MM-dd'))
        .lte('events.event_date', format(endDate, 'yyyy-MM-dd'));

      const { data, error } = await query;
      if (error) throw error;

      // Group attendance by date
      const attendanceByDate = (data || []).reduce((acc, record) => {
        const date = record.events.event_date;
        if (!acc[date]) {
          acc[date] = { present: 0, absent: 0, total: 0 };
        }
        acc[date][record.status === 'present' ? 'present' : 'absent']++;
        acc[date].total++;
        return acc;
      }, {} as Record<string, { present: number; absent: number; total: number }>);

      // Generate all dates in range and fill gaps
      const dateRange = eachDayOfInterval({ start: startDate, end: endDate });
      const attendanceTrend = dateRange.map(date => {
        const dateStr = format(date, 'yyyy-MM-dd');
        const dayData = attendanceByDate[dateStr] || { present: 0, absent: 0, total: 0 };
        
        return {
          date: format(date, 'MMM dd'),
          fullDate: dateStr,
          attendance: dayData.total > 0 ? Math.round((dayData.present / dayData.total) * 100) : 0,
          present: dayData.present,
          absent: dayData.absent,
          total: dayData.total,
        };
      });

      // Calculate overall stats
      const totalAttendance = Object.values(attendanceByDate).reduce(
        (sum, day) => sum + day.total, 0
      );
      const totalPresent = Object.values(attendanceByDate).reduce(
        (sum, day) => sum + day.present, 0
      );
      const overallRate = totalAttendance > 0 ? Math.round((totalPresent / totalAttendance) * 100) : 0;

      // Calculate trend (compare first half vs second half of period)
      const midPoint = Math.floor(attendanceTrend.length / 2);
      const firstHalf = attendanceTrend.slice(0, midPoint);
      const secondHalf = attendanceTrend.slice(midPoint);
      
      const firstHalfAvg = firstHalf.length > 0 
        ? firstHalf.reduce((sum, day) => sum + day.attendance, 0) / firstHalf.length 
        : 0;
      const secondHalfAvg = secondHalf.length > 0 
        ? secondHalf.reduce((sum, day) => sum + day.attendance, 0) / secondHalf.length 
        : 0;
      
      const trendChange = firstHalfAvg > 0 ? ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100 : 0;

      return {
        trend: attendanceTrend,
        overallRate,
        totalEvents: Object.keys(attendanceByDate).length,
        totalAttendance,
        trendChange: Math.round(trendChange),
      };
    },
    enabled: true,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Attendance Trends
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="text-muted-foreground">Loading attendance data...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!attendanceData || attendanceData.trend.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Attendance Trends
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-80 flex items-center justify-center">
            <div className="text-muted-foreground">No attendance data available</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Attendance Trends
        </CardTitle>
        <div className="flex gap-6 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="text-2xl font-bold text-foreground">{attendanceData.overallRate}%</div>
            <span>Overall Rate</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-2xl font-bold text-foreground">{attendanceData.totalEvents}</div>
            <span>Events</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center text-sm ${
              attendanceData.trendChange >= 0 ? 'text-green-600' : 'text-red-600'
            }`}>
              <span className="mr-1">
                {attendanceData.trendChange >= 0 ? '↗' : '↘'}
              </span>
              <span className="font-medium">{Math.abs(attendanceData.trendChange)}%</span>
            </div>
            <span>Trend</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={attendanceData.trend}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="date" 
              tick={{ fontSize: 12 }}
              interval="preserveStartEnd"
            />
            <YAxis 
              tick={{ fontSize: 12 }}
              domain={[0, 100]}
              tickFormatter={(value) => `${value}%`}
            />
            <Tooltip 
              formatter={(value, name) => [`${value}%`, 'Attendance']}
              labelFormatter={(label) => `Date: ${label}`}
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div className="bg-background border rounded p-3 shadow-lg">
                      <p className="font-medium">{label}</p>
                      <p className="text-sm text-green-600">
                        Present: {data.present}
                      </p>
                      <p className="text-sm text-red-600">
                        Absent: {data.absent}
                      </p>
                      <p className="text-sm font-medium">
                        Rate: {data.attendance}%
                      </p>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Area 
              type="monotone" 
              dataKey="attendance" 
              stroke="#10b981" 
              fill="#10b981" 
              fillOpacity={0.1}
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};