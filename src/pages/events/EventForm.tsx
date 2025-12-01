import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Users, Calendar as CalendarIcon, BookOpen, Settings as SettingsIcon, BarChart3, ClipboardList, CheckCircle2, XCircle } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { AttendanceDialog } from '@/components/groups/AttendanceDialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

const eventFormSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  event_type: z.enum(['regular', 'guest', 'family_site_visit']),
  guest_name: z.string().optional(),
  guest_company: z.string().optional(),
  guest_industry: z.string().optional(),
  event_date: z.date({ required_error: 'Date is required' }),
  start_time: z.string().min(1, 'Start time is required'),
  end_time: z.string().min(1, 'End time is required'),
  recurrence_pattern: z.string(),
  recurrence_end_date: z.date().optional(),
});

type EventFormValues = z.infer<typeof eventFormSchema>;

const EventForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { groupId, eventId } = useParams();
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const isEditing = !!eventId;
  const [attendanceDialogOpen, setAttendanceDialogOpen] = useState(false);

  // Fetch group data for sidebar context
  const { data: group } = useQuery({
    queryKey: ['group-detail', groupId],
    queryFn: async () => {
      if (!groupId) return null;
      const { data, error } = await supabase
        .from('groups')
        .select(`
          *,
          sites (
            name,
            countries (name)
          ),
          profiles!groups_assigned_user_id_fkey (full_name)
        `)
        .eq('id', groupId)
        .single();
      
      if (error) throw error;
      return data;
    },
    enabled: !!groupId && !!user,
  });

  const form = useForm<EventFormValues>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: '',
      description: '',
      event_type: 'regular',
      guest_name: '',
      guest_company: '',
      guest_industry: '',
      event_date: new Date(),
      start_time: '09:00',
      end_time: '10:00',
      recurrence_pattern: 'never',
      recurrence_end_date: undefined,
    },
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  // Fetch event data if editing
  const { data: event, isLoading: eventLoading } = useQuery({
    queryKey: ['event', eventId],
    queryFn: async () => {
      if (!eventId) return null;
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!eventId && !!user,
  });

  // Fetch attendance for this event if editing
  const { data: attendance } = useQuery({
    queryKey: ['event-attendance', eventId],
    queryFn: async () => {
      if (!eventId) return null;
      const { data, error } = await supabase
        .from('attendance')
        .select(`
          *,
          people:person_id (
            id,
            first_name,
            last_name,
            photo_url
          )
        `)
        .eq('event_id', eventId);
      if (error) throw error;
      return data;
    },
    enabled: !!eventId && !!user,
  });

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  };

  useEffect(() => {
    if (event) {
      form.reset({
        title: event.title,
        description: event.description || '',
        event_type: (event as any).event_type || 'regular',
        guest_name: (event as any).guest_name || '',
        guest_company: (event as any).guest_company || '',
        guest_industry: (event as any).guest_industry || '',
        event_date: new Date(event.event_date),
        start_time: event.start_time,
        end_time: event.end_time,
        recurrence_pattern: event.recurrence_pattern,
        recurrence_end_date: event.recurrence_end_date ? new Date(event.recurrence_end_date) : undefined,
      });
    }
  }, [event, form]);

  // Generate recurring event dates
  const generateRecurringDates = (startDate: Date, pattern: string, endDate?: Date): Date[] => {
    const dates: Date[] = [];
    let currentDate = new Date(startDate);
    const maxDate = endDate || new Date(startDate.getFullYear() + 1, startDate.getMonth(), startDate.getDate());

    let count = 0;
    const maxOccurrences = 365;

    while (currentDate <= maxDate && count < maxOccurrences) {
      dates.push(new Date(currentDate));
      count++;

      switch (pattern) {
        case 'daily':
          currentDate.setDate(currentDate.getDate() + 1);
          break;
        case 'weekday':
          do {
            currentDate.setDate(currentDate.getDate() + 1);
          } while (currentDate.getDay() === 0 || currentDate.getDay() === 6);
          break;
        case 'weekly':
          currentDate.setDate(currentDate.getDate() + 7);
          break;
        case 'biweekly':
          currentDate.setDate(currentDate.getDate() + 14);
          break;
        case 'monthly_weekday':
          const dayOfWeek = startDate.getDay();
          const weekOfMonth = Math.ceil(startDate.getDate() / 7);
          currentDate.setMonth(currentDate.getMonth() + 1);
          currentDate.setDate(1);
          while (currentDate.getDay() !== dayOfWeek) {
            currentDate.setDate(currentDate.getDate() + 1);
          }
          currentDate.setDate(currentDate.getDate() + (weekOfMonth - 1) * 7);
          break;
        case 'monthly_date':
          currentDate.setMonth(currentDate.getMonth() + 1);
          break;
        case 'yearly':
          currentDate.setFullYear(currentDate.getFullYear() + 1);
          break;
        default:
          return dates;
      }
    }

    return dates;
  };

  const mutation = useMutation({
    mutationFn: async (eventData: EventFormValues) => {
      const baseEvent = {
        title: eventData.title,
        description: eventData.description,
        event_type: eventData.event_type || 'regular',
        guest_name: eventData.event_type === 'guest' ? (eventData.guest_name || null) : null,
        guest_company: eventData.event_type === 'guest' ? (eventData.guest_company || null) : null,
        guest_industry: eventData.event_type === 'guest' ? (eventData.guest_industry || null) : null,
        start_time: eventData.start_time,
        end_time: eventData.end_time,
        recurrence_pattern: 'never',
        recurrence_end_date: null,
        group_id: groupId,
      };

      if (isEditing) {
        // Update existing event
        const { error } = await supabase
          .from('events')
          .update({
            ...baseEvent,
            event_date: format(eventData.event_date, 'yyyy-MM-dd'),
          })
          .eq('id', eventId);
        if (error) throw error;
      } else {
        // Create new event(s)
        const events = [];
        
        if (eventData.recurrence_pattern === 'never') {
          events.push({
            ...baseEvent,
            event_date: format(eventData.event_date, 'yyyy-MM-dd'),
          });
        } else {
          const dates = generateRecurringDates(
            eventData.event_date,
            eventData.recurrence_pattern,
            eventData.recurrence_end_date
          );

          for (const date of dates) {
            events.push({
              ...baseEvent,
              event_date: format(date, 'yyyy-MM-dd'),
            });
          }
        }

        const { error } = await supabase
          .from('events')
          .insert(events);
        if (error) throw error;

        return events.length;
      }
    },
    onSuccess: (count) => {
      queryClient.invalidateQueries({ queryKey: ['group-events', groupId] });
      if (isEditing) {
        toast.success('Event updated successfully');
      } else {
        toast.success(`${count} event${count && count > 1 ? 's' : ''} created successfully`);
      }
      navigate(`/groups/${groupId}`);
    },
    onError: (error: any) => {
      toast.error(`Failed to ${isEditing ? 'update' : 'create'} event: ` + error.message);
    },
  });

  const handleSubmit = (data: EventFormValues) => {
    mutation.mutate(data);
  };

  const recurrencePattern = form.watch('recurrence_pattern');
  const eventType = form.watch('event_type');

  if (loading || !user || (isEditing && eventLoading)) {
    return null;
  }

  return (
    <Layout>
      <div className="min-h-screen bg-background">
        {/* Header */}
        <div className="border-b bg-card">
          <div className="container mx-auto px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" onClick={() => navigate(`/groups/${groupId}`)}>
                  <ArrowLeft className="h-5 w-5" />
                </Button>
                <div>
                  <h1 className="text-2xl font-bold">{group?.name || 'Loading...'}</h1>
                  <p className="text-sm text-muted-foreground">
                    {group?.sites?.name} • {group?.sites?.countries?.name}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm">
                  <ClipboardList className="h-4 w-4 mr-2" />
                  Notes
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="container mx-auto px-6 py-6">
          <div className="flex gap-6">
            {/* Sidebar */}
            <div className="w-64 flex-shrink-0">
              <nav className="space-y-1">
                <button
                  onClick={() => navigate(`/groups/${groupId}`)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg hover:bg-muted transition-colors text-left"
                >
                  <Users className="h-5 w-5 text-muted-foreground" />
                  <span>Members</span>
                </button>
                <button
                  onClick={() => navigate(`/groups/${groupId}`)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg bg-primary text-primary-foreground transition-colors text-left"
                >
                  <CalendarIcon className="h-5 w-5" />
                  <span>Events</span>
                </button>
                <button
                  onClick={() => navigate(`/groups/${groupId}`)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg hover:bg-muted transition-colors text-left"
                >
                  <BookOpen className="h-5 w-5 text-muted-foreground" />
                  <span>Resources</span>
                </button>
                <button
                  onClick={() => navigate(`/groups/${groupId}`)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg hover:bg-muted transition-colors text-left"
                >
                  <SettingsIcon className="h-5 w-5 text-muted-foreground" />
                  <span>Settings</span>
                </button>
                <button
                  onClick={() => navigate(`/groups/${groupId}`)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg hover:bg-muted transition-colors text-left"
                >
                  <BarChart3 className="h-5 w-5 text-muted-foreground" />
                  <span>Overview</span>
                </button>
                <button
                  onClick={() => navigate(`/groups/${groupId}`)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-lg hover:bg-muted transition-colors text-left"
                >
                  <ClipboardList className="h-5 w-5 text-muted-foreground" />
                  <span>Attendance</span>
                </button>
              </nav>
            </div>

            {/* Form Content */}
            <div className="flex-1">
              <div className="grid gap-6" style={{ gridTemplateColumns: isEditing ? '1fr 400px' : '1fr' }}>
                <Card>
                  <CardHeader>
                    <CardTitle>{isEditing ? 'Edit Event' : 'Create Event'}</CardTitle>
                  </CardHeader>
                  <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Title</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Event title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="event_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Event Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select event type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="regular">Regular</SelectItem>
                          <SelectItem value="guest">Guest</SelectItem>
                          <SelectItem value="family_site_visit">Family Site Visit</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {eventType === 'guest' && (
                  <>
                    <FormField
                      control={form.control}
                      name="guest_name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Guest Name</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Name of the guest" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="guest_company"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Name</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Company name" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="guest_industry"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Industry</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Industry" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea {...field} placeholder="Event description" rows={3} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="event_date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Date</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  'w-full pl-3 text-left font-normal',
                                  !field.value && 'text-muted-foreground'
                                )}
                              >
                                {field.value ? format(field.value, 'PPP') : <span>Pick a date</span>}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <FormField
                      control={form.control}
                      name="start_time"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Start Time</FormLabel>
                          <FormControl>
                            <Input {...field} type="time" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="end_time"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>End Time</FormLabel>
                          <FormControl>
                            <Input {...field} type="time" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <FormField
                  control={form.control}
                  name="recurrence_pattern"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Recurrence</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select recurrence" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="never">Does not repeat</SelectItem>
                          <SelectItem value="daily">Daily</SelectItem>
                          <SelectItem value="weekday">Every weekday (Mon-Fri)</SelectItem>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="biweekly">Biweekly</SelectItem>
                          <SelectItem value="monthly_weekday">Monthly (same day of week)</SelectItem>
                          <SelectItem value="monthly_date">Monthly (same date)</SelectItem>
                          <SelectItem value="yearly">Yearly</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {recurrencePattern !== 'never' && (
                  <FormField
                    control={form.control}
                    name="recurrence_end_date"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel>Ends On</FormLabel>
                        <Popover>
                          <PopoverTrigger asChild>
                            <FormControl>
                              <Button
                                variant="outline"
                                className={cn(
                                  'w-full pl-3 text-left font-normal',
                                  !field.value && 'text-muted-foreground'
                                )}
                              >
                                {field.value ? format(field.value, 'PPP') : <span>Pick an end date</span>}
                                <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                              </Button>
                            </FormControl>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={field.value}
                              onSelect={field.onChange}
                              disabled={(date) => date < form.getValues('event_date')}
                            />
                          </PopoverContent>
                        </Popover>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => navigate(`/groups/${groupId}`)}>
                    {t('common.cancel')}
                  </Button>
                  <Button type="submit" disabled={mutation.isPending}>
                    {mutation.isPending ? t('common.saving') : t('common.save')}
                  </Button>
                </div>
              </form>
            </Form>
                </CardContent>
                </Card>

                {/* Attendance Section (only show when editing) */}
                {isEditing && event && (
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle>Attendance</CardTitle>
                        <Button
                          size="sm"
                          onClick={() => setAttendanceDialogOpen(true)}
                        >
                          Take Attendance
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {!attendance || attendance.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No attendance recorded yet.</p>
                        ) : (
                          <>
                            <div className="text-sm text-muted-foreground mb-4">
                              {attendance.filter(a => a.status === 'present').length} of {attendance.length} present
                            </div>
                            {attendance.map((record) => {
                              const person = record.people as any;
                              if (!person) return null;
                              
                              return (
                                <div
                                  key={record.id}
                                  className="flex items-center gap-3 p-2 rounded-lg border"
                                >
                                  <Avatar className="h-8 w-8">
                                    <AvatarImage src={person.photo_url || undefined} />
                                    <AvatarFallback className="text-xs">
                                      {getInitials(person.first_name, person.last_name)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-medium truncate">
                                      {person.first_name} {person.last_name}
                                    </div>
                                  </div>
                                  {record.status === 'present' ? (
                                    <Badge variant="default" className="gap-1">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Present
                                    </Badge>
                                  ) : (
                                    <Badge variant="secondary" className="gap-1">
                                      <XCircle className="h-3 w-3" />
                                      Absent
                                    </Badge>
                                  )}
                                </div>
                              );
                            })}
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Attendance Dialog */}
      {isEditing && event && groupId && (
        <AttendanceDialog
          open={attendanceDialogOpen}
          onOpenChange={setAttendanceDialogOpen}
          eventId={eventId!}
          eventTitle={event.title}
          eventDate={event.event_date}
          groupId={groupId}
        />
      )}
    </Layout>
  );
};

export default EventForm;
