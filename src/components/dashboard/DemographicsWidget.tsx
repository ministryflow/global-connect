import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DashboardFilters } from './DashboardFilters';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { Users } from 'lucide-react';

interface DemographicsWidgetProps {
  filters: DashboardFilters;
}

const GENDER_COLORS = {
  male: '#3b82f6',
  female: '#ec4899',
  unassigned: '#6b7280',
};

const AGE_COLORS = {
  '0-5': '#3b82f6',
  '6-8': '#10b981', 
  '9-12': '#f59e0b',
  '13-17': '#ef4444',
  'No age data': '#6b7280',
};

export const DemographicsWidget = ({ filters }: DemographicsWidgetProps) => {
  const { data: demographics, isLoading } = useQuery({
    queryKey: ['demographics', filters],
    queryFn: async () => {
      let query = supabase.from('person_groups').select(`
        *,
        people!inner (id, gender, is_child, birthday),
        groups!inner (
          id,
          site_id,
          sites!inner (country_id)
        )
      `).eq('is_active', true);

      // Apply filters
      if (filters.countryId) {
        query = query.eq('groups.sites.country_id', filters.countryId);
      }
      if (filters.siteId) {
        query = query.eq('groups.site_id', filters.siteId);
      }

      const { data, error } = await query;
      if (error) throw error;

      const people = data?.filter(p => p.people) || [];

      // Calculate gender breakdown for children only
      const genderBreakdown = people.reduce((acc, person) => {
        // Only include children in gender demographics
        if (!person.people.is_child) {
          return acc;
        }
        
        const gender = person.people.gender || 'unassigned';
        acc[gender] = (acc[gender] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Calculate age breakdown for children only
      const ageBreakdown = people.reduce((acc, person) => {
        // Only include children in age demographics
        if (!person.people.is_child) {
          return acc;
        }

        let ageCategory = 'No age data';
        
        if (person.people.birthday) {
          const birthDate = new Date(person.people.birthday);
          const today = new Date();
          const age = Math.floor((today.getTime() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000));
          
          if (age >= 0 && age <= 5) {
            ageCategory = '0-5';
          } else if (age >= 6 && age <= 8) {
            ageCategory = '6-8';
          } else if (age >= 9 && age <= 12) {
            ageCategory = '9-12';
          } else if (age >= 13 && age <= 17) {
            ageCategory = '13-17';
          } else {
            ageCategory = 'No age data';
          }
        }
        
        acc[ageCategory] = (acc[ageCategory] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      // Format data for charts
      const genderData = Object.entries(genderBreakdown).map(([gender, count]) => ({
        name: gender.charAt(0).toUpperCase() + gender.slice(1),
        value: count,
        color: GENDER_COLORS[gender as keyof typeof GENDER_COLORS] || GENDER_COLORS.unassigned,
      }));

      const ageData = Object.entries(ageBreakdown).map(([category, count]) => ({
        name: category,
        value: count,
        color: AGE_COLORS[category as keyof typeof AGE_COLORS],
      }));

      return {
        gender: genderData,
        age: ageData,
        total: people.length,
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
              <Users className="h-5 w-5" />
              Gender Demographics (Children)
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
              <Users className="h-5 w-5" />
              Age Demographics (Children)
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

  if (!demographics || demographics.total === 0) {
    return (
      <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Gender Demographics (Children)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <div className="text-muted-foreground">No data available</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Age Demographics (Children)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <div className="text-muted-foreground">No data available</div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-1 lg:grid-cols-2">
      {/* Gender Demographics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Gender Demographics
          </CardTitle>
        </CardHeader>
        <CardContent>
          {demographics.gender.length > 0 ? (
            <div className="space-y-4">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={demographics.gender}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {demographics.gender.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [value, name]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-3 justify-center">
                {demographics.gender.map((entry) => (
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
          ) : (
            <div className="h-64 flex items-center justify-center text-muted-foreground">
              No gender data available
            </div>
          )}
        </CardContent>
      </Card>

      {/* Age Demographics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Age Demographics (Children)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {demographics.age.length > 0 ? (
            <div className="space-y-4">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={demographics.age}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {demographics.age.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-3 justify-center">
                {demographics.age.map((entry) => (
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
          ) : (
            <div className="h-64 flex items-center justify-center text-muted-foreground">
              No age data available
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};