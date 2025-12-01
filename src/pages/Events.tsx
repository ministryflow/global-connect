import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Calendar as CalendarIcon, Clock, MapPin, Users, Search, Filter, ExternalLink } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { usePermissions } from '@/hooks/usePermissions';

interface Event {
  id: string;
  title: string;
  description: string;
  event_date: string;
  start_time: string;
  end_time: string;
  event_type: string;
  guest_name?: string;
  guest_company?: string;
  guest_industry?: string;
  created_at: string;
  groups: {
    id: string;
    name: string;
    timezone: string;
    sites: {
      id: string;
      name: string;
      country_id: string;
      countries: {
        id: string;
        name: string;
      };
    };
  };
}

export default function Events() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { data: permissions } = usePermissions();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<string>('all');
  const [selectedSite, setSelectedSite] = useState<string>('all');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  // Fetch countries based on permissions
  const { data: countries } = useQuery({
    queryKey: ['countries', permissions?.allowedCountries],
    queryFn: async () => {
      if (!permissions) return [];

      let query = supabase
        .from('countries')
        .select('id, name')
        .order('name');

      // Filter based on permissions
      if (!permissions.isMasterAdmin && permissions.allowedCountries.length > 0) {
        query = query.in('id', permissions.allowedCountries);
      } else if (!permissions.isMasterAdmin) {
        return [];
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!permissions,
  });

  // Fetch sites based on selected country and permissions
  const { data: sites } = useQuery({
    queryKey: ['sites', selectedCountry, permissions?.allowedSites],
    queryFn: async () => {
      if (selectedCountry === 'all' || !permissions) return [];

      let query = supabase
        .from('sites')
        .select('id, name')
        .eq('country_id', selectedCountry)
        .order('name');

      // Filter based on permissions
      if (!permissions.isMasterAdmin && permissions.allowedSites.length > 0) {
        query = query.in('id', permissions.allowedSites);
      } else if (!permissions.isMasterAdmin) {
        return [];
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: selectedCountry !== 'all' && !!permissions,
  });

  // Fetch all events with filters
  const { data: events, isLoading } = useQuery({
    queryKey: ['all-events', selectedCountry, selectedSite, eventTypeFilter, searchQuery, permissions?.allowedGroups],
    queryFn: async () => {
      if (!permissions) return [];

      let query = supabase
        .from('events')
        .select(`
          *,
          groups!inner (
            id,
            name,
            timezone,
            sites!inner (
              id,
              name,
              country_id,
              countries!inner (
                id,
                name
              )
            )
          )
        `)
        .order('event_date', { ascending: false });

      // Apply permissions filter first
      if (!permissions.isMasterAdmin) {
        if (permissions.allowedGroups.length > 0) {
          query = query.in('group_id', permissions.allowedGroups);
        } else {
          // If no groups allowed, return empty
          return [];
        }
      }

      // Apply country filter
      if (selectedCountry !== 'all') {
        query = query.eq('groups.sites.country_id', selectedCountry);
      }

      // Apply site filter
      if (selectedSite !== 'all') {
        query = query.eq('groups.sites.id', selectedSite);
      }

      // Apply event type filter
      if (eventTypeFilter !== 'all') {
        query = query.eq('event_type', eventTypeFilter);
      }

      const { data, error } = await query;
      if (error) throw error;

      // Apply search filter
      let filteredData = data || [];
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        filteredData = filteredData.filter(event => 
          event.title.toLowerCase().includes(query) ||
          event.description?.toLowerCase().includes(query) ||
          event.groups.name.toLowerCase().includes(query) ||
          event.guest_name?.toLowerCase().includes(query)
        );
      }

      return filteredData as Event[];
    },
    enabled: !!user && !!permissions,
  });

  const formatEventTime = (date: string, time: string, timezone: string) => {
    try {
      const dateTimeString = `${date}T${time}`;
      return formatInTimeZone(new Date(dateTimeString), timezone, 'HH:mm');
    } catch (error) {
      return time;
    }
  };

  const formatEventDate = (date: string) => {
    try {
      return format(parseISO(date), 'EEEE, MMMM d, yyyy');
    } catch (error) {
      return date;
    }
  };

  const getEventTypeBadge = (type: string) => {
    switch (type) {
      case 'guest':
        return <Badge variant="secondary" className="bg-blue-100 text-blue-800">Guest Event</Badge>;
      case 'special':
        return <Badge variant="secondary" className="bg-purple-100 text-purple-800">Special Event</Badge>;
      default:
        return <Badge variant="outline">Regular Event</Badge>;
    }
  };

  const clearFilters = () => {
    setSelectedCountry('all');
    setSelectedSite('all');
    setEventTypeFilter('all');
    setSearchQuery('');
  };

  const hasActiveFilters = selectedCountry !== 'all' || selectedSite !== 'all' || eventTypeFilter !== 'all' || searchQuery;

  if (loading) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">All Events</h1>
          <p className="text-muted-foreground">
            View and manage events across all groups
          </p>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filters
              </CardTitle>
              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear Filters
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search events..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>

              {/* Country Filter */}
              <Select value={selectedCountry} onValueChange={(value) => {
                setSelectedCountry(value);
                setSelectedSite('all'); // Reset site when country changes
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="All Countries" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Countries</SelectItem>
                  {countries?.map((country) => (
                    <SelectItem key={country.id} value={country.id}>
                      {country.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Site Filter */}
              <Select 
                value={selectedSite} 
                onValueChange={setSelectedSite}
                disabled={selectedCountry === 'all'}
              >
                <SelectTrigger>
                  <SelectValue placeholder={selectedCountry === 'all' ? 'Select Country First' : 'All Sites'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sites</SelectItem>
                  {sites?.map((site) => (
                    <SelectItem key={site.id} value={site.id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Event Type Filter */}
              <Select value={eventTypeFilter} onValueChange={setEventTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Event Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Event Types</SelectItem>
                  <SelectItem value="regular">Regular Events</SelectItem>
                  <SelectItem value="guest">Guest Events</SelectItem>
                  <SelectItem value="special">Special Events</SelectItem>
                </SelectContent>
              </Select>

              {/* Results Count */}
              <div className="flex items-center text-sm text-muted-foreground">
                {isLoading ? (
                  'Loading...'
                ) : (
                  `${events?.length || 0} events found`
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Events List */}
        <div className="space-y-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">Loading events...</p>
            </div>
          ) : events && events.length > 0 ? (
            events.map((event) => (
              <Card key={event.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-3">
                      {/* Event Title and Type */}
                      <div className="flex items-start gap-3">
                        <div className="flex-1">
                          <h3 className="text-lg font-semibold">{event.title}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            {getEventTypeBadge(event.event_type)}
                          </div>
                        </div>
                      </div>

                      {/* Event Description */}
                      {event.description && (
                        <p className="text-muted-foreground">{event.description}</p>
                      )}

                      {/* Guest Information for Guest Events */}
                      {event.event_type === 'guest' && (
                        <div className="bg-blue-50 p-3 rounded-lg space-y-2">
                          {event.guest_name && (
                            <p className="text-sm"><strong>Guest:</strong> {event.guest_name}</p>
                          )}
                          {event.guest_company && (
                            <p className="text-sm"><strong>Company:</strong> {event.guest_company}</p>
                          )}
                          {event.guest_industry && (
                            <p className="text-sm"><strong>Industry:</strong> {event.guest_industry}</p>
                          )}
                        </div>
                      )}

                      {/* Event Details */}
                      <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="h-4 w-4" />
                          {formatEventDate(event.event_date)}
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          {formatEventTime(event.event_date, event.start_time, event.groups.timezone)} - 
                          {formatEventTime(event.event_date, event.end_time, event.groups.timezone)}
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4" />
                          {event.groups.name}
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4" />
                          {event.groups.sites.name}, {event.groups.sites.countries.name}
                        </div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/groups/${event.groups.id}?tab=events`)}
                      className="ml-4 flex-shrink-0"
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      View Group
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <div className="text-center py-12">
              <CalendarIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">
                {hasActiveFilters ? 'No events found matching your filters' : 'No events scheduled'}
              </p>
              {hasActiveFilters && (
                <Button variant="outline" onClick={clearFilters} className="mt-2">
                  Clear Filters
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}