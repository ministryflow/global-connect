import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DashboardFilters } from './DashboardFilters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { FileText, Clock, CheckCircle, XCircle } from 'lucide-react';
import { format, subDays, eachWeekOfInterval, startOfWeek, endOfWeek } from 'date-fns';

interface ApplicationsWidgetProps {
  filters: DashboardFilters;
}

const STATUS_COLORS = {
  pending: '#f59e0b',
  approved: '#10b981',
  rejected: '#ef4444',
};

export const ApplicationsWidget = ({ filters }: ApplicationsWidgetProps) => {
  const { data: applicationsData, isLoading } = useQuery({
    queryKey: ['applications-data', filters],
    queryFn: async () => {
      // Default to last 6 months if no date filter to ensure we capture applications
      const endDate = filters.endDate || new Date();
      const startDate = filters.startDate || subDays(endDate, 180); // 6 months

      let query = supabase.from('applications').select(`
        *,
        sites (
          id,
          name,
          country_id
        )
      `);

      // Apply filters - only apply if we have actual filter values (not "all")
      if (filters.countryId && filters.countryId !== 'all') {
        query = query.eq('sites.country_id', filters.countryId);
      }
      if (filters.siteId && filters.siteId !== 'all') {
        query = query.eq('site_id', filters.siteId);
      }

      // Apply date range only if filters are explicitly set
      if (filters.startDate || filters.endDate) {
        query = query
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());
      }

      const { data, error } = await query;
      if (error) throw error;
      
      console.log('Applications query result:', { 
        count: data?.length || 0, 
        hasDateFilter: !!(filters.startDate || filters.endDate),
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        filters,
        sampleApplication: data?.[0] ? {
          id: data[0].id,
          created_at: data[0].created_at,
          status: data[0].status
        } : 'No applications found'
      });

      // Calculate status breakdown
      const statusBreakdown = (data || []).reduce((acc, app) => {
        const status = app.status || 'pending';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Format status data for pie chart
      const statusData = Object.entries(statusBreakdown).map(([status, count]) => ({
        name: status.charAt(0).toUpperCase() + status.slice(1),
        value: count,
        color: STATUS_COLORS[status as keyof typeof STATUS_COLORS] || STATUS_COLORS.pending,
      }));

      // Group applications by week
      const weeks = eachWeekOfInterval(
        { start: startDate, end: endDate },
        { weekStartsOn: 1 } // Monday
      );

      const weeklyData = weeks.map(weekStart => {
        const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
        const weekApplications = (data || []).filter(app => {
          const appDate = new Date(app.created_at);
          return appDate >= weekStart && appDate <= weekEnd;
        });

        return {
          week: format(weekStart, 'MMM dd'),
          total: weekApplications.length,
          pending: weekApplications.filter(app => (app.status || 'pending') === 'pending').length,
          approved: weekApplications.filter(app => app.status === 'approved').length,
          rejected: weekApplications.filter(app => app.status === 'rejected').length,
        };
      });

      // Calculate totals and trends
      const total = data?.length || 0;
      const pending = statusBreakdown.pending || 0;
      const approved = statusBreakdown.approved || 0;
      const rejected = statusBreakdown.rejected || 0;

      // Calculate week-over-week trend
      const lastWeek = weeklyData[weeklyData.length - 1]?.total || 0;
      const previousWeek = weeklyData[weeklyData.length - 2]?.total || 0;
      const weeklyTrend = previousWeek > 0 ? ((lastWeek - previousWeek) / previousWeek) * 100 : 0;

      return {
        total,
        pending,
        approved,
        rejected,
        statusData,
        weeklyData,
        weeklyTrend: Math.round(weeklyTrend),
      };
    },
    enabled: true,
  });

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Application Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <div className="text-muted-foreground">Loading...</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Weekly Applications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <div className="text-muted-foreground">Loading...</div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!applicationsData || applicationsData.total === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Application Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <div className="text-muted-foreground">No applications in selected period</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Weekly Applications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <div className="text-muted-foreground">No applications in selected period</div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <FileText className="h-8 w-8 text-blue-600" />
              <div>
                <div className="text-2xl font-bold">{applicationsData.total}</div>
                <div className="text-xs text-muted-foreground">Total Applications</div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Clock className="h-8 w-8 text-amber-600" />
              <div>
                <div className="text-2xl font-bold">{applicationsData.pending}</div>
                <div className="text-xs text-muted-foreground">Pending Review</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div>
                <div className="text-2xl font-bold">{applicationsData.approved}</div>
                <div className="text-xs text-muted-foreground">Approved</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <XCircle className="h-8 w-8 text-red-600" />
              <div>
                <div className="text-2xl font-bold">{applicationsData.rejected}</div>
                <div className="text-xs text-muted-foreground">Rejected</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
        {/* Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Application Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={applicationsData.statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {applicationsData.statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-3 justify-center">
                {applicationsData.statusData.map((entry) => (
                  <div key={entry.name} className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="text-sm">{entry.value} {entry.name}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weekly Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Weekly Applications
            </CardTitle>
            <div className="flex items-center gap-2 text-sm">
              <div className={`flex items-center ${
                applicationsData.weeklyTrend >= 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                <span className="mr-1">
                  {applicationsData.weeklyTrend >= 0 ? '↗' : '↘'}
                </span>
                <span className="font-medium">{Math.abs(applicationsData.weeklyTrend)}%</span>
              </div>
              <span className="text-muted-foreground">vs last week</span>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={applicationsData.weeklyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="total" fill="#3b82f6" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};