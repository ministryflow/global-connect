import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Check } from 'lucide-react';
import { format, subDays, startOfMonth, startOfQuarter, startOfYear } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CheckCircle2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

interface AttendanceReportTableProps {
  groupId: string;
  onTakeAttendance?: (event: { id: string; title: string; date: string }) => void;
}

type TimePeriod = '30days' | 'month' | 'quarter' | 'year';

export const AttendanceReportTable = ({ groupId, onTakeAttendance }: AttendanceReportTableProps) => {
  const [timePeriod, setTimePeriod] = useState<TimePeriod>('30days');
  const [showRemovedMembers, setShowRemovedMembers] = useState(false);

  const getDateRange = () => {
    const today = new Date();
    const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
    
    switch (timePeriod) {
      case '30days':
        return { start: subDays(endOfToday, 30), end: endOfToday };
      case 'month':
        return { start: startOfMonth(today), end: endOfToday };
      case 'quarter':
        return { start: startOfQuarter(today), end: endOfToday };
      case 'year':
        return { start: startOfYear(today), end: endOfToday };
      default:
        return { start: subDays(endOfToday, 30), end: endOfToday };
    }
  };

  const dateRange = getDateRange();

  // Fetch members (active and optionally removed)
  const { data: members } = useQuery({
    queryKey: ['group-members-attendance', groupId, showRemovedMembers],
    queryFn: async () => {
      let query = supabase
        .from('person_groups')
        .select(`
          person_id,
          created_at,
          is_active,
          removed_at,
          people (
            id,
            first_name,
            last_name,
            photo_url
          )
        `)
        .eq('group_id', groupId)
        .order('created_at', { ascending: true });
      
      // Only filter to active members if not showing removed
      if (!showRemovedMembers) {
        query = query.eq('is_active', true);
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      return data;
    },
    enabled: !!groupId,
  });

  // Fetch events in date range
  const { data: events } = useQuery({
    queryKey: ['group-events-range', groupId, dateRange.start, dateRange.end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('group_id', groupId)
        .gte('event_date', format(dateRange.start, 'yyyy-MM-dd'))
        .lte('event_date', format(dateRange.end, 'yyyy-MM-dd'))
        .order('event_date', { ascending: true });
      
      if (error) throw error;
      return data;
    },
    enabled: !!groupId,
  });

  // Fetch attendance records
  const { data: attendanceRecords } = useQuery({
    queryKey: ['attendance-records', groupId, dateRange.start, dateRange.end],
    queryFn: async () => {
      if (!events?.length) return [];
      
      const eventIds = events.map(e => e.id);
      const { data, error } = await supabase
        .from('attendance')
        .select('*')
        .in('event_id', eventIds);
      
      if (error) throw error;
      return data;
    },
    enabled: !!events?.length,
  });

  const getAttendanceStatus = (personId: string, eventId: string) => {
    const record = attendanceRecords?.find(
      r => r.person_id === personId && r.event_id === eventId
    );
    return record?.status || null;
  };

  const hasAnyAttendance = (eventId: string) => {
    return attendanceRecords?.some(r => r.event_id === eventId) || false;
  };

  const isEventUpcoming = (eventDate: string, startTime: string) => {
    const eventDateTime = new Date(`${eventDate}T${startTime}`);
    const now = new Date();
    const oneHourBefore = new Date(eventDateTime.getTime() - 60 * 60 * 1000);
    return now >= oneHourBefore && now <= new Date(eventDateTime.getTime() + 2 * 60 * 60 * 1000);
  };

  const isEventPastOrUpcoming = (eventDate: string, startTime: string) => {
    const eventDateTime = new Date(`${eventDate}T${startTime}`);
    const now = new Date();
    // Event is in the past or within the 1-hour window before it starts
    const oneHourBefore = new Date(eventDateTime.getTime() - 60 * 60 * 1000);
    return now >= oneHourBefore;
  };

  const calculateAttendancePercentage = (personId: string) => {
    const eventsWithAttendance = events?.filter(e => hasAnyAttendance(e.id)) || [];
    if (!eventsWithAttendance.length) return 0;
    
    const presentCount = eventsWithAttendance.filter(event => {
      const status = getAttendanceStatus(personId, event.id);
      return status === 'present';
    }).length;
    
    return Math.round((presentCount / eventsWithAttendance.length) * 100);
  };

  const calculateEventTotal = (eventId: string) => {
    if (!members?.length) return 0;
    
    return members.filter(member => {
      const status = getAttendanceStatus(member.person_id, eventId);
      return status === 'present';
    }).length;
  };

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Select value={timePeriod} onValueChange={(value) => setTimePeriod(value as TimePeriod)}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30days">Last 30 Days</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="quarter">This Quarter</SelectItem>
              <SelectItem value="year">This Year</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center space-x-2">
          <Checkbox
            id="show-removed"
            checked={showRemovedMembers}
            onCheckedChange={(checked) => setShowRemovedMembers(checked as boolean)}
          />
          <Label
            htmlFor="show-removed"
            className="text-sm font-normal cursor-pointer"
          >
            Show removed members
          </Label>
        </div>
      </div>

      <div className="border rounded-lg overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky left-0 bg-background z-10 min-w-[280px]">First Name • Last Name</TableHead>
              <TableHead className="text-center min-w-[80px]">%</TableHead>
              {events?.map(event => (
                <TableHead key={event.id} className="text-center min-w-[120px]">
                  <div className="text-xs font-semibold">{format(new Date(event.event_date), 'MMM dd').toUpperCase()}</div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {members?.map(member => {
              const person = member.people;
              if (!person) return null;

              const percentage = calculateAttendancePercentage(member.person_id);
              const isRemoved = !member.is_active;

              return (
                <TableRow key={member.person_id} className={cn(isRemoved && "opacity-60 bg-muted/30")}>
                  <TableCell className="sticky left-0 bg-background z-10">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={person.photo_url || undefined} />
                        <AvatarFallback className="text-xs">
                          {getInitials(person.first_name, person.last_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-medium">
                          {person.first_name} {person.last_name}
                          {isRemoved && <span className="ml-2 text-xs text-muted-foreground">(Removed)</span>}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {member.created_at && (
                            `Joined ${format(new Date(member.created_at), 'MMM d, yyyy')}`
                          )}
                          {isRemoved && member.removed_at && (
                            <> • Removed {format(new Date(member.removed_at), 'MMM d, yyyy')}</>
                          )}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className="font-semibold">
                      {percentage}%
                    </span>
                  </TableCell>
                  {events?.map(event => {
                    const status = getAttendanceStatus(member.person_id, event.id);
                    const hasAttendance = hasAnyAttendance(event.id);
                    
                    return (
                      <TableCell key={event.id} className="text-center">
                        {hasAttendance ? (
                          status === 'present' ? (
                            <Check className="h-5 w-5 text-green-600 mx-auto" />
                          ) : (
                            <span className="text-muted-foreground text-xs">-</span>
                          )
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              );
            })}
            
            {/* Totals Row */}
            <TableRow className="bg-muted/50 font-semibold border-t-2">
              <TableCell className="sticky left-0 bg-muted/50 z-10">Attendance totals:</TableCell>
              <TableCell></TableCell>
              {events?.map(event => {
                const hasAttendance = hasAnyAttendance(event.id);
                const canTakeAttendance = isEventPastOrUpcoming(event.event_date, event.start_time);
                
                return (
                  <TableCell key={event.id} className="text-center">
                    {hasAttendance ? (
                      <div className="text-sm">
                        {calculateEventTotal(event.id)} of {members?.length || 0}
                      </div>
                    ) : canTakeAttendance && onTakeAttendance ? (
                      <Button
                        variant="link"
                        size="sm"
                        className="h-auto p-0 text-xs"
                        onClick={() => onTakeAttendance({
                          id: event.id,
                          title: event.title,
                          date: event.event_date,
                        })}
                      >
                        Take attendance
                      </Button>
                    ) : (
                      <span className="text-muted-foreground text-xs">-</span>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          </TableBody>
        </Table>
      </div>

      {!events?.length && (
        <div className="text-center py-12 text-muted-foreground">
          No events found in the selected time period
        </div>
      )}
    </div>
  );
};