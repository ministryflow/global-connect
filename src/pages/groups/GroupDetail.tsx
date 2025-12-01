import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Check, Users, Calendar as CalendarIcon, BookOpen, Settings, BarChart3, ClipboardList, Mail, Printer, Download, Plus, Edit, X, Trash2, ArrowLeft, CheckCircle2, XCircle, ExternalLink, RotateCcw, DollarSign } from 'lucide-react';
import { AddMemberDialog } from '@/components/groups/AddMemberDialog';
import { EditRoleDialog } from '@/components/groups/EditRoleDialog';
import { NotesDialog } from '@/components/groups/NotesDialog';
import { AttendanceDialog } from '@/components/groups/AttendanceDialog';
import { AttendanceReportTable } from '@/components/groups/AttendanceReportTable';
import { GroupSettingsForm } from '@/components/groups/GroupSettingsForm';
import { ResourceDialog } from '@/components/groups/ResourceDialog';
import { GroupOverviewStats } from '@/components/groups/GroupOverviewStats';
import { PurchaseRequestDialog } from '@/components/groups/PurchaseRequestDialog';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { formatInTimeZone } from 'date-fns-tz';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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

type TabType = 'members' | 'events' | 'resources' | 'settings' | 'overview' | 'attendance' | 'purchases';
type EventFormMode = 'list' | 'create' | 'edit';

const GroupDetail = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('members');
  const [searchQuery, setSearchQuery] = useState('');
  const [addMemberDialogOpen, setAddMemberDialogOpen] = useState(false);
  const [notesDialogOpen, setNotesDialogOpen] = useState(false);
  const [editRoleDialogOpen, setEditRoleDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [editingMember, setEditingMember] = useState<{ person_id: string; name: string; role: 'member' | 'leader' } | null>(null);
  const [removingMember, setRemovingMember] = useState<{ person_id: string; name: string } | null>(null);
  const [eventFormMode, setEventFormMode] = useState<EventFormMode>('list');
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [attendanceDialogOpen, setAttendanceDialogOpen] = useState(false);
  const [resourceDialogOpen, setResourceDialogOpen] = useState(false);
  const [editingResource, setEditingResource] = useState<{ id: string; name: string; url: string; description?: string; event_id?: string } | null>(null);
  const [deletingResource, setDeletingResource] = useState<{ id: string; name: string } | null>(null);
  const [showRemovedMembers, setShowRemovedMembers] = useState(false);
  const [restoringMember, setRestoringMember] = useState<{ person_id: string; name: string } | null>(null);
  const [purchaseRequestDialogOpen, setPurchaseRequestDialogOpen] = useState(false);
  const [editingPurchaseRequest, setEditingPurchaseRequest] = useState<any>(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  // Handle tab query parameter
  useEffect(() => {
    const tab = searchParams.get('tab') as TabType;
    if (tab && ['members', 'events', 'resources', 'settings', 'overview', 'attendance', 'purchases'].includes(tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const { data: group, isLoading } = useQuery({
    queryKey: ['group-detail', id],
    queryFn: async () => {
      if (!id) return null;
      
      // First get the group with site info
      const { data: groupData, error: groupError } = await supabase
        .from('groups')
        .select(`
          *,
          sites!inner (
            id,
            name,
            country_id,
            countries (
              id,
              name
            )
          ),
          profiles!groups_assigned_user_id_fkey (full_name)
        `)
        .eq('id', id)
        .single();
      
      if (groupError) {
        console.error('Group query error:', groupError);
        throw groupError;
      }
      
      return groupData;
    },
    enabled: !!id && !!user,
  });

  // Fetch members for this group
  const { data: members } = useQuery({
    queryKey: ['group-members', id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from('person_groups')
        .select(`
          *,
          people (
            id,
            first_name,
            last_name,
            email,
            phone,
            photo_url,
            created_at,
            is_child
          )
        `)
        .eq('group_id', id)
        .eq('is_active', true)
        .order('created_at', { ascending: true });
      
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  // Fetch removed members for this group
  const { data: removedMembers } = useQuery({
    queryKey: ['group-removed-members', id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from('person_groups')
        .select(`
          *,
          people (
            id,
            first_name,
            last_name,
            email,
            phone,
            photo_url,
            created_at,
            is_child
          )
        `)
        .eq('group_id', id)
        .eq('is_active', false)
        .order('removed_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user && showRemovedMembers,
  });

  // Fetch events for this group
  const { data: events } = useQuery({
    queryKey: ['group-events', id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('group_id', id)
        .order('event_date', { ascending: true });
      
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  // Generate recurring event dates
  // Delete event mutation
  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: string) => {
      const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-events', id] });
      toast.success('Event deleted successfully');
    },
    onError: (error) => {
      toast.error('Failed to delete event');
      console.error(error);
    },
  });

  // Add member mutation
  const addMemberMutation = useMutation({
    mutationFn: async (memberData: { person_id: string; role: 'member' | 'leader' }) => {
      const { data, error } = await supabase
        .from('person_groups')
        .insert([{
          person_id: memberData.person_id,
          group_id: id,
          role: memberData.role,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-members', id] });
      toast.success('Member added successfully');
    },
    onError: (error) => {
      toast.error('Failed to add member');
      console.error(error);
    },
  });

  // Remove member mutation (soft delete)
  const removeMemberMutation = useMutation({
    mutationFn: async (personId: string) => {
      const { error } = await supabase
        .from('person_groups')
        .update({ 
          is_active: false,
          removed_at: new Date().toISOString()
        })
        .eq('group_id', id)
        .eq('person_id', personId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-members', id] });
      queryClient.invalidateQueries({ queryKey: ['attendance-report', id] });
      toast.success('Member removed successfully');
      setRemovingMember(null);
    },
    onError: (error) => {
      toast.error('Failed to remove member');
      console.error(error);
    },
  });

  // Update member role mutation
  const updateMemberRoleMutation = useMutation({
    mutationFn: async ({ personId, role }: { personId: string; role: 'member' | 'leader' }) => {
      const { error } = await supabase
        .from('person_groups')
        .update({ role })
        .eq('group_id', id)
        .eq('person_id', personId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-members', id] });
      toast.success('Role updated successfully');
      setEditingMember(null);
    },
    onError: (error) => {
      toast.error('Failed to update role');
      console.error(error);
    },
  });

  // Restore member mutation
  const restoreMemberMutation = useMutation({
    mutationFn: async (personId: string) => {
      const { error } = await supabase
        .from('person_groups')
        .update({ 
          is_active: true,
          removed_at: null
        })
        .eq('group_id', id)
        .eq('person_id', personId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-members', id] });
      queryClient.invalidateQueries({ queryKey: ['group-removed-members', id] });
      toast.success('Member restored successfully');
      setRestoringMember(null);
    },
    onError: (error) => {
      toast.error('Failed to restore member');
      console.error(error);
    },
  });

  // Event form
  const eventForm = useForm<EventFormValues>({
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

  // Fetch event data when editing
  const { data: editingEvent } = useQuery({
    queryKey: ['event', editingEventId],
    queryFn: async () => {
      if (!editingEventId) return null;
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('id', editingEventId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!editingEventId && !!user,
  });

  // Fetch attendance for editing event
  const { data: attendance } = useQuery({
    queryKey: ['event-attendance', editingEventId],
    queryFn: async () => {
      if (!editingEventId) return null;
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
        .eq('event_id', editingEventId);
      if (error) throw error;
      return data;
    },
    enabled: !!editingEventId && !!user && eventFormMode === 'edit',
  });

  // Fetch resources
  const { data: resources } = useQuery({
    queryKey: ['group-resources', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('resources')
        .select(`
          *,
          events (
            id,
            title,
            event_date
          )
        `)
        .eq('group_id', id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  // Delete resource mutation
  const deleteResourceMutation = useMutation({
    mutationFn: async (resourceId: string) => {
      const { error } = await supabase
        .from('resources')
        .delete()
        .eq('id', resourceId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-resources', id] });
      toast.success(t('resources.deleteSuccess'));
      setDeletingResource(null);
    },
    onError: (error) => {
      toast.error(t('resources.deleteError'));
      console.error(error);
    },
  });

  // Mock purchase requests data
  const mockPurchaseRequests = [
    {
      id: '1',
      item: 'Art Supplies',
      description: 'Colored pencils, markers, and drawing paper for art activities',
      url: 'https://amazon.com/art-supplies-set',
      amount: 85.50,
      category: 'supplies',
      justification: 'Need supplies for upcoming art workshop with kids',
      status: 'pending',
      requestedBy: 'Sarah Johnson',
      requestedAt: '2024-12-01T10:30:00Z',
      reviewedBy: null,
      reviewedAt: null,
      groupId: id,
    },
    {
      id: '2',
      item: 'Pizza for Field Trip',
      description: 'Lunch for 20 kids during museum field trip',
      url: '',
      amount: 125.00,
      category: 'field_trips',
      justification: 'Field trip lunch for museum visit next Friday',
      status: 'approved',
      requestedBy: 'Mike Thompson',
      requestedAt: '2024-11-28T14:15:00Z',
      reviewedBy: 'Jennifer Davis',
      reviewedAt: '2024-11-29T09:00:00Z',
      groupId: id,
    },
    {
      id: '3',
      item: 'Basketball',
      description: 'New basketball for outdoor activities',
      url: 'https://target.com/spalding-basketball',
      amount: 35.99,
      category: 'equipment',
      justification: 'Current basketball is deflated and cannot be repaired',
      status: 'declined',
      requestedBy: 'Alex Chen',
      requestedAt: '2024-11-25T16:45:00Z',
      reviewedBy: 'Jennifer Davis',
      reviewedAt: '2024-11-26T11:30:00Z',
      groupId: id,
    },
    {
      id: '4',
      item: 'Healthy Snacks',
      description: 'Granola bars, fruit cups, and crackers',
      url: 'https://costco.com/healthy-snacks-variety-pack',
      amount: 42.75,
      category: 'snacks',
      justification: 'Weekly snack supply for afternoon program',
      status: 'approved',
      requestedBy: 'Lisa Rodriguez',
      requestedAt: '2024-11-30T08:20:00Z',
      reviewedBy: 'Jennifer Davis',
      reviewedAt: '2024-12-01T07:45:00Z',
      groupId: id,
    },
  ];

  // Filter purchase requests by selected month/year
  const filteredPurchaseRequests = mockPurchaseRequests.filter(request => {
    const requestDate = new Date(request.requestedAt);
    return requestDate.getMonth() === selectedMonth && requestDate.getFullYear() === selectedYear;
  });

  // Calculate monthly total
  const monthlyTotal = filteredPurchaseRequests
    .filter(request => request.status === 'approved')
    .reduce((total, request) => total + request.amount, 0);

  // Handle purchase request submission
  const handlePurchaseRequestSubmit = async (data: any) => {
    // In a real app, this would make an API call
    console.log('Submitting purchase request:', data);
    toast.success('Purchase request submitted successfully');
    setPurchaseRequestDialogOpen(false);
    setEditingPurchaseRequest(null);
  };

  // Handle purchase request approval/decline
  const handlePurchaseRequestAction = async (requestId: string, action: 'approve' | 'decline') => {
    // In a real app, this would make an API call
    console.log(`${action}ing purchase request:`, requestId);
    toast.success(`Purchase request ${action}d successfully`);
  };

  // Update form when editing event
  useEffect(() => {
    if (editingEvent && eventFormMode === 'edit') {
      eventForm.reset({
        title: editingEvent.title,
        description: editingEvent.description || '',
        event_type: (editingEvent as any).event_type || 'regular',
        guest_name: (editingEvent as any).guest_name || '',
        guest_company: (editingEvent as any).guest_company || '',
        guest_industry: (editingEvent as any).guest_industry || '',
        event_date: new Date(editingEvent.event_date),
        start_time: editingEvent.start_time,
        end_time: editingEvent.end_time,
        recurrence_pattern: editingEvent.recurrence_pattern || 'never',
        recurrence_end_date: editingEvent.recurrence_end_date ? new Date(editingEvent.recurrence_end_date) : undefined,
      });
    }
  }, [editingEvent, eventFormMode, eventForm]);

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

  // Event mutation
  const eventMutation = useMutation({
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
        group_id: id,
      };

      if (eventFormMode === 'edit' && editingEventId) {
        // Update existing event
        const { error } = await supabase
          .from('events')
          .update({
            ...baseEvent,
            event_date: format(eventData.event_date, 'yyyy-MM-dd'),
          })
          .eq('id', editingEventId);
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
      queryClient.invalidateQueries({ queryKey: ['group-events', id] });
      queryClient.invalidateQueries({ queryKey: ['event-attendance', editingEventId] });
      queryClient.invalidateQueries({ queryKey: ['attendance-report', id] });
      queryClient.invalidateQueries({ queryKey: ['all-event-attendance', id] });
      queryClient.invalidateQueries({ queryKey: ['attendance-records'] });
      if (eventFormMode === 'edit') {
        toast.success('Event updated successfully');
      } else {
        toast.success(`${count} event${count && count > 1 ? 's' : ''} created successfully`);
      }
      setEventFormMode('list');
      setEditingEventId(null);
      eventForm.reset();
    },
    onError: (error: any) => {
      toast.error(`Failed to ${eventFormMode === 'edit' ? 'update' : 'create'} event: ` + error.message);
    },
  });

  if (loading || !user || isLoading) {
    return null;
  }

  if (!group) {
    return (
      <Layout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">{t('common.error')}: Group not found</p>
        </div>
      </Layout>
    );
  }

  const countryName = group.sites?.countries?.name || 'Unknown';
  // Combine active and removed members when showing removed
  const allMembers = showRemovedMembers 
    ? [...(members || []), ...(removedMembers || [])]
    : (members || []);

  const filteredMembers = allMembers?.filter(m => {
    const person = m.people;
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      person?.first_name?.toLowerCase().includes(query) ||
      person?.last_name?.toLowerCase().includes(query)
    );
  });

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' });
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (confirm('Are you sure you want to delete this event?')) {
      await deleteEventMutation.mutateAsync(eventId);
    }
  };

  const eventsOnSelectedDate = events?.filter(event => {
    const eventDate = new Date(event.event_date);
    return selectedDate && 
      eventDate.getFullYear() === selectedDate.getFullYear() &&
      eventDate.getMonth() === selectedDate.getMonth() &&
      eventDate.getDate() === selectedDate.getDate();
  }) || [];

  const eventDates = events?.map(e => new Date(e.event_date)) || [];

  const handleAddMember = async (memberData: { person_id: string; role: 'member' | 'leader' }) => {
    await addMemberMutation.mutateAsync(memberData);
  };

  const handleRemoveMember = (personId: string, firstName: string, lastName: string) => {
    setRemovingMember({ person_id: personId, name: `${firstName} ${lastName}` });
  };

  const confirmRemoveMember = async () => {
    if (removingMember) {
      await removeMemberMutation.mutateAsync(removingMember.person_id);
    }
  };

  const handleRestoreMember = (personId: string, firstName: string, lastName: string) => {
    setRestoringMember({ person_id: personId, name: `${firstName} ${lastName}` });
  };

  const confirmRestoreMember = async () => {
    if (restoringMember) {
      await restoreMemberMutation.mutateAsync(restoringMember.person_id);
    }
  };

  const handleEditRole = (personId: string, firstName: string, lastName: string, currentRole: 'member' | 'leader') => {
    setEditingMember({ 
      person_id: personId, 
      name: `${firstName} ${lastName}`,
      role: currentRole 
    });
    setEditRoleDialogOpen(true);
  };

  const handleRoleUpdate = async (data: { role: 'member' | 'leader' }) => {
    if (editingMember) {
      await updateMemberRoleMutation.mutateAsync({
        personId: editingMember.person_id,
        role: data.role,
      });
    }
  };

  const existingMemberIds = members?.map(m => m.person_id) || [];

  const formatEventTime = (date: string, time: string) => {
    const groupTimezone = group?.timezone || 'America/New_York';
    const dateTimeString = `${date}T${time}`;
    try {
      return formatInTimeZone(new Date(dateTimeString), groupTimezone, 'HH:mm');
    } catch (error) {
      return time; // Fallback to original time if formatting fails
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-6">
            {/* Group Image */}
            <div className="w-48 h-32 rounded-lg overflow-hidden border bg-muted flex items-center justify-center">
              {group.image_url ? (
                <img src={group.image_url} alt={group.name} className="w-full h-full object-cover" />
              ) : (
                <div className="text-4xl font-bold text-muted-foreground/30">
                  {group.name.charAt(0)}
                </div>
              )}
            </div>
            
            {/* Group Info */}
            <div className="space-y-2">
              <h1 className="text-4xl font-bold text-foreground">{group.name}</h1>
              <div className="flex items-center gap-3">
                <Badge variant="secondary" className="text-sm">
                  {countryName}
                </Badge>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  {group.is_open ? (
                    <>
                      <Check className="h-4 w-4 text-green-500" />
                      <span>Accepting members</span>
                    </>
                  ) : (
                    <>
                      <X className="h-4 w-4 text-destructive" />
                      <span>Closed to new members</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
          
          <Button variant="outline" onClick={() => setNotesDialogOpen(true)}>Notes</Button>
        </div>

        {/* Main Content Area */}
        <div className="flex gap-6">
          {/* Left Sidebar */}
          <div className="w-48 space-y-2">
            <button
              onClick={() => setActiveTab('members')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'members'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                <span>Members</span>
              </div>
              {filteredMembers && (
                <Badge variant="secondary" className="h-5 w-5 flex items-center justify-center p-0 text-xs">
                  {filteredMembers.length}
                </Badge>
              )}
            </button>

            <button
              onClick={() => setActiveTab('events')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'events'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" />
                <span>Events</span>
              </div>
              {events && events.length > 0 && (
                <Badge variant="secondary" className="h-5 w-5 flex items-center justify-center p-0 text-xs">
                  {events.length}
                </Badge>
              )}
            </button>

            <button
              onClick={() => setActiveTab('resources')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'resources'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <BookOpen className="h-4 w-4" />
              <span>Resources</span>
            </button>

            <button
              onClick={() => setActiveTab('purchases')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'purchases'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <DollarSign className="h-4 w-4" />
              <span>Purchase Requests</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === 'settings'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </button>

            <div className="pt-4">
              <p className="px-3 text-xs font-semibold text-muted-foreground mb-2">REPORTS</p>
              <button
                onClick={() => setActiveTab('overview')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'overview'
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
              >
                <BarChart3 className="h-4 w-4" />
                <span>Overview</span>
              </button>

              <button
                onClick={() => setActiveTab('attendance')}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === 'attendance'
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
              >
                <ClipboardList className="h-4 w-4" />
                <span>Attendance</span>
              </button>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 bg-card rounded-lg border border-border p-6">
            {activeTab === 'members' && (
              <div className="space-y-4">
                {/* Search and Actions */}
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 max-w-md">
                    <Input
                      placeholder="Search by name"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Member Count and Actions */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-lg font-medium">
                      {filteredMembers?.length || 0} {filteredMembers?.length === 1 ? 'Member' : 'Members'}
                    </span>
                    <Button variant="ghost" size="icon">
                      <Mail className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon">
                      <Printer className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon">
                      <Download className="h-4 w-4" />
                    </Button>
                  </div>
                  <Button onClick={() => setAddMemberDialogOpen(true)} disabled={!group.is_open}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add member
                  </Button>
                </div>

                {/* Show Removed Members Checkbox */}
                <div className="flex items-center space-x-2 mb-4">
                  <Checkbox 
                    id="show-removed"
                    checked={showRemovedMembers}
                    onCheckedChange={setShowRemovedMembers}
                  />
                  <label 
                    htmlFor="show-removed" 
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    Show removed members
                  </label>
                </div>

                {/* Members Table */}
                <div className="border rounded-lg">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">
                          <Checkbox />
                        </TableHead>
                        <TableHead className="w-12"></TableHead>
                        <TableHead>FIRST NAME</TableHead>
                        <TableHead>LAST NAME</TableHead>
                        <TableHead>ROLE</TableHead>
                        <TableHead>EMAIL ADDRESS</TableHead>
                        <TableHead>PHONE NUMBER</TableHead>
                        <TableHead>MEMBER SINCE</TableHead>
                        <TableHead className="w-12"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMembers && filteredMembers.length > 0 ? (
                        filteredMembers.map((member) => {
                          const person = member.people;
                          if (!person) return null;
                          
                          const isRemoved = !member.is_active;
                          
                          return (
                            <TableRow 
                              key={member.person_id} 
                              className={isRemoved ? 'opacity-60 bg-muted/20' : ''}
                            >
                              <TableCell>
                                <Checkbox />
                              </TableCell>
                              <TableCell>
                                <Avatar className="h-8 w-8">
                                  <AvatarImage src={person.photo_url || undefined} />
                                  <AvatarFallback>
                                    {getInitials(person.first_name, person.last_name)}
                                  </AvatarFallback>
                                </Avatar>
                              </TableCell>
                              <TableCell 
                                className="font-medium cursor-pointer hover:text-primary transition-colors"
                                onClick={() => navigate(`/people/${person.id}`)}
                              >
                                {person.first_name}
                                {isRemoved && <span className="ml-1 text-xs text-muted-foreground">(Removed)</span>}
                              </TableCell>
                              <TableCell 
                                className="cursor-pointer hover:text-primary transition-colors"
                                onClick={() => navigate(`/people/${person.id}`)}
                              >
                                {person.last_name}
                              </TableCell>
                              <TableCell>
                                <span className="capitalize">{member.role}</span>
                                {!person.is_child && !isRemoved && (
                                  <Button 
                                    variant="link" 
                                    size="sm" 
                                    className="ml-1 h-auto p-0 text-xs"
                                    onClick={() => handleEditRole(person.id, person.first_name, person.last_name, member.role as 'member' | 'leader')}
                                  >
                                    Edit
                                  </Button>
                                )}
                              </TableCell>
                              <TableCell className="text-muted-foreground">{person.email || '-'}</TableCell>
                              <TableCell className="text-muted-foreground">{person.phone || '-'}</TableCell>
                              <TableCell className="text-muted-foreground">
                                {isRemoved && member.removed_at
                                  ? `Removed ${formatDate(member.removed_at)}`
                                  : (person.created_at ? formatDate(person.created_at) : '-')
                                }
                              </TableCell>
                              <TableCell>
                                {isRemoved ? (
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-8 w-8 text-green-600 hover:text-green-700"
                                    onClick={() => handleRestoreMember(person.id, person.first_name, person.last_name)}
                                    title="Restore member"
                                  >
                                    <RotateCcw className="h-4 w-4" />
                                  </Button>
                                ) : (
                                  <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="h-8 w-8 text-destructive hover:text-destructive"
                                    onClick={() => handleRemoveMember(person.id, person.first_name, person.last_name)}
                                  >
                                    <X className="h-4 w-4" />
                                  </Button>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={10} className="text-center text-muted-foreground py-8">
                            No members found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {activeTab === 'events' && (
              <div className="space-y-6">
                {eventFormMode === 'list' ? (
                  <>
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <h2 className="text-2xl font-bold">Events</h2>
                      <Button onClick={() => setEventFormMode('create')}>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Event
                      </Button>
                    </div>

                    {/* Events List */}
                    {events && events.length > 0 ? (
                          <div className="space-y-3">
                            {events.map((event) => {
                              return (
                                <div key={event.id} className="border rounded-lg p-4 space-y-2 bg-card">
                                  <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2">
                                        <h4 className="font-semibold text-lg">{event.title}</h4>
                                        <Badge variant="outline" className="capitalize">
                                          {((event as any).event_type || 'regular').replace('_', ' ')}
                                        </Badge>
                                      </div>
                                      <div className="flex items-center gap-2 mt-1">
                                        <p className="text-sm text-muted-foreground">
                                          {formatDate(event.event_date)}
                                        </p>
                                        <span className="text-muted-foreground">•</span>
                                        <p className="text-sm text-muted-foreground">
                                          {formatEventTime(event.event_date, event.start_time)} - {formatEventTime(event.event_date, event.end_time)}
                                        </p>
                                      </div>
                                      {(event as any).event_type === 'guest' && (
                                        <div className="mt-2 text-sm text-muted-foreground space-y-1">
                                          {(event as any).guest_name && (
                                            <p><strong>Guest:</strong> {(event as any).guest_name}</p>
                                          )}
                                          {(event as any).guest_company && (
                                            <p><strong>Company:</strong> {(event as any).guest_company}</p>
                                          )}
                                          {(event as any).guest_industry && (
                                            <p><strong>Industry:</strong> {(event as any).guest_industry}</p>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    <div className="flex gap-1 flex-shrink-0">
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => {
                                          setEditingEventId(event.id);
                                          setEventFormMode('edit');
                                        }}
                                        className="h-8 w-8"
                                      >
                                        <Edit className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleDeleteEvent(event.id)}
                                        className="h-8 w-8 text-destructive hover:text-destructive"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                  {event.description && (
                                    <p className="text-sm text-muted-foreground">{event.description}</p>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      ) : (
                        <div className="text-center py-12 text-muted-foreground">
                          <CalendarIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                          <p>No events scheduled</p>
                          <p className="text-sm mt-2">Create your first event to get started</p>
                        </div>
                      )}
                  </>
                ) : (
                  <div className="grid gap-6" style={{ gridTemplateColumns: eventFormMode === 'edit' ? '1fr 400px' : '1fr' }}>
                    {/* Event Form */}
                    <Card>
                      <CardHeader>
                        <div className="flex items-center gap-4">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setEventFormMode('list');
                              setEditingEventId(null);
                              eventForm.reset();
                            }}
                          >
                            <ArrowLeft className="h-5 w-5" />
                          </Button>
                          <CardTitle>{eventFormMode === 'edit' ? 'Edit Event' : 'Create Event'}</CardTitle>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <Form {...eventForm}>
                          <form onSubmit={eventForm.handleSubmit((data) => eventMutation.mutate(data))} className="space-y-6">
                            <FormField
                              control={eventForm.control}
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
                              control={eventForm.control}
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

                            {eventForm.watch('event_type') === 'guest' && (
                              <>
                                <FormField
                                  control={eventForm.control}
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
                                  control={eventForm.control}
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
                                  control={eventForm.control}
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
                              control={eventForm.control}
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
                                control={eventForm.control}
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
                                  control={eventForm.control}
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
                                  control={eventForm.control}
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

                            {eventFormMode === 'create' && (
                              <>
                                <FormField
                                  control={eventForm.control}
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

                                {eventForm.watch('recurrence_pattern') !== 'never' && (
                                  <FormField
                                    control={eventForm.control}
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
                                              disabled={(date) => date < eventForm.getValues('event_date')}
                                            />
                                          </PopoverContent>
                                        </Popover>
                                        <FormMessage />
                                      </FormItem>
                                    )}
                                  />
                                )}
                              </>
                            )}

                            <div className="flex gap-3">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  setEventFormMode('list');
                                  setEditingEventId(null);
                                  eventForm.reset();
                                }}
                              >
                                Cancel
                              </Button>
                              <Button type="submit" disabled={eventMutation.isPending}>
                                {eventMutation.isPending ? 'Saving...' : 'Save Event'}
                              </Button>
                            </div>
                          </form>
                        </Form>
                      </CardContent>
                    </Card>

                    {/* Attendance Section - Only show when editing */}
                    {eventFormMode === 'edit' && editingEvent && (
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
                )}
              </div>
            )}

            {activeTab === 'resources' && (
              <div className="space-y-4">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">{t('resources.title')}</h2>
                  <Button onClick={() => {
                    setEditingResource(null);
                    setResourceDialogOpen(true);
                  }}>
                    <Plus className="h-4 w-4 mr-2" />
                    {t('resources.addResource')}
                  </Button>
                </div>

                {/* Resources List */}
                {resources && resources.length > 0 ? (
                  <div className="grid gap-4">
                    {resources.map((resource: any) => (
                      <Card key={resource.id}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start gap-3">
                                <BookOpen className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <h3 className="font-semibold text-lg mb-1">{resource.name}</h3>
                                  {resource.description && (
                                    <p className="text-sm text-muted-foreground mb-2">{resource.description}</p>
                                  )}
                                  <a
                                    href={resource.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm text-primary hover:underline break-all"
                                  >
                                    {resource.url}
                                  </a>
                                  {resource.events && (
                                    <div className="mt-2">
                                      <Badge variant="secondary" className="text-xs">
                                        {t('resources.linkedTo')}: {resource.events.title}
                                      </Badge>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditingResource({
                                    id: resource.id,
                                    name: resource.name,
                                    url: resource.url,
                                    description: resource.description,
                                    event_id: resource.event_id,
                                  });
                                  setResourceDialogOpen(true);
                                }}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setDeletingResource({ id: resource.id, name: resource.name })}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 border rounded-lg">
                    <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                    <p className="text-muted-foreground mb-4">{t('resources.noResources')}</p>
                    <Button onClick={() => {
                      setEditingResource(null);
                      setResourceDialogOpen(true);
                    }}>
                      <Plus className="h-4 w-4 mr-2" />
                      {t('resources.addResource')}
                    </Button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'purchases' && (
              <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Purchase Requests</h2>
                  <Button onClick={() => setPurchaseRequestDialogOpen(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    New Request
                  </Button>
                </div>

                {/* Filters */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium">Filter by month:</label>
                    <Select value={selectedMonth.toString()} onValueChange={(value) => setSelectedMonth(parseInt(value))}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => (
                          <SelectItem key={i} value={i.toString()}>
                            {new Date(2024, i, 1).toLocaleString('default', { month: 'long' })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium">Year:</label>
                    <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
                      <SelectTrigger className="w-24">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="2024">2024</SelectItem>
                        <SelectItem value="2025">2025</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="ml-auto">
                    <div className="text-lg font-semibold">
                      Monthly Total: <span className="text-green-600">${monthlyTotal.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                {/* Purchase Requests List */}
                {filteredPurchaseRequests.length > 0 ? (
                  <div className="space-y-4">
                    {filteredPurchaseRequests.map((request) => (
                      <Card key={request.id}>
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-start gap-4">
                                <div className="flex-1">
                                  <div className="flex items-center gap-3 mb-2">
                                    <h3 className="font-semibold text-lg">{request.item}</h3>
                                    <Badge 
                                      variant={
                                        request.status === 'approved' 
                                          ? 'default' 
                                          : request.status === 'declined' 
                                          ? 'destructive' 
                                          : 'secondary'
                                      }
                                      className="capitalize"
                                    >
                                      {request.status}
                                    </Badge>
                                  </div>
                                  
                                  {request.description && (
                                    <p className="text-muted-foreground mb-3">{request.description}</p>
                                  )}
                                  
                                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                    <div>
                                      <span className="font-medium">Amount:</span>
                                      <p className="text-lg font-semibold text-green-600">${request.amount.toFixed(2)}</p>
                                    </div>
                                    <div>
                                      <span className="font-medium">Category:</span>
                                      <p className="capitalize">{request.category.replace('_', ' ')}</p>
                                    </div>
                                    <div>
                                      <span className="font-medium">Requested by:</span>
                                      <p>{request.requestedBy}</p>
                                    </div>
                                    <div>
                                      <span className="font-medium">Requested:</span>
                                      <p>{new Date(request.requestedAt).toLocaleDateString()}</p>
                                    </div>
                                  </div>

                                  {request.url && (
                                    <div className="mt-3">
                                      <span className="font-medium">Item URL:</span>
                                      <a 
                                        href={request.url} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="text-primary hover:underline ml-2 inline-flex items-center gap-1"
                                      >
                                        View Product
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    </div>
                                  )}

                                  <div className="mt-3">
                                    <span className="font-medium">Justification:</span>
                                    <p className="text-muted-foreground">{request.justification}</p>
                                  </div>

                                  {request.reviewedBy && (
                                    <div className="mt-3 pt-3 border-t">
                                      <p className="text-sm text-muted-foreground">
                                        {request.status === 'approved' ? 'Approved' : 'Declined'} by {request.reviewedBy} on {new Date(request.reviewedAt!).toLocaleDateString()}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 ml-4">
                              {request.status === 'pending' && (
                                <>
                                  <Button 
                                    size="sm" 
                                    variant="default"
                                    onClick={() => handlePurchaseRequestAction(request.id, 'approve')}
                                  >
                                    <CheckCircle2 className="h-4 w-4 mr-1" />
                                    Approve
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="destructive"
                                    onClick={() => handlePurchaseRequestAction(request.id, 'decline')}
                                  >
                                    <XCircle className="h-4 w-4 mr-1" />
                                    Decline
                                  </Button>
                                </>
                              )}
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => {
                                  setEditingPurchaseRequest(request);
                                  setPurchaseRequestDialogOpen(true);
                                }}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 border rounded-lg">
                    <DollarSign className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                    <p className="text-muted-foreground mb-4">No purchase requests for this month</p>
                    <Button onClick={() => setPurchaseRequestDialogOpen(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create First Request
                    </Button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'settings' && (
              <div>
                <GroupSettingsForm groupId={id!} initialData={group} />
              </div>
            )}

            {activeTab === 'overview' && (
              <GroupOverviewStats groupId={id!} />
            )}

            {activeTab === 'attendance' && (
              <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Attendance Report</h2>
                  <Button variant="outline">
                    <Printer className="mr-2 h-4 w-4" />
                    Print
                  </Button>
                </div>

                {/* Attendance Report Table */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold">Attendance History</h3>
                  <AttendanceReportTable 
                    groupId={id || ''} 
                    onTakeAttendance={(event) => {
                      setEditingEventId(event.id);
                      setEventFormMode('edit');
                      setActiveTab('events');
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Member Dialog */}
      <AddMemberDialog
        open={addMemberDialogOpen}
        onOpenChange={setAddMemberDialogOpen}
        onSubmit={handleAddMember}
        groupId={id || ''}
        existingMemberIds={existingMemberIds}
      />

      {/* Edit Role Dialog */}
      <EditRoleDialog
        open={editRoleDialogOpen}
        onOpenChange={setEditRoleDialogOpen}
        onSubmit={handleRoleUpdate}
        currentRole={editingMember?.role || 'member'}
        memberName={editingMember?.name || ''}
      />

      {/* Notes Dialog */}
      <NotesDialog
        open={notesDialogOpen}
        onOpenChange={setNotesDialogOpen}
        groupId={id || ''}
        groupName={group?.name || ''}
      />

      {/* Attendance Dialog */}
      {editingEventId && editingEvent && (
        <AttendanceDialog
          open={attendanceDialogOpen}
          onOpenChange={setAttendanceDialogOpen}
          eventId={editingEventId}
          eventTitle={editingEvent.title}
          eventDate={editingEvent.event_date}
          groupId={id || ''}
        />
      )}

      {/* Resource Dialog */}
      <ResourceDialog
        open={resourceDialogOpen}
        onOpenChange={(open) => {
          setResourceDialogOpen(open);
          if (!open) setEditingResource(null);
        }}
        groupId={id || ''}
        resourceId={editingResource?.id}
        initialData={editingResource || undefined}
        events={events || []}
      />

      {/* Remove Member Confirmation */}
      <AlertDialog open={!!removingMember} onOpenChange={() => setRemovingMember(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {removingMember?.name} from this group? They will be removed from the members list, but all historical data including attendance records will be preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRemoveMember} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Restore Member Confirmation */}
      <AlertDialog open={!!restoringMember} onOpenChange={() => setRestoringMember(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to restore {restoringMember?.name} to this group? They will be reactivated as a member.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRestoreMember} className="bg-green-600 text-white hover:bg-green-700">
              Restore
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Resource Confirmation */}
      <AlertDialog open={!!deletingResource} onOpenChange={() => setDeletingResource(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('resources.deleteConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('resources.deleteConfirmDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deletingResource && deleteResourceMutation.mutate(deletingResource.id)} 
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Purchase Request Dialog */}
      <PurchaseRequestDialog
        open={purchaseRequestDialogOpen}
        onOpenChange={(open) => {
          setPurchaseRequestDialogOpen(open);
          if (!open) setEditingPurchaseRequest(null);
        }}
        groupId={id || ''}
        onSubmit={handlePurchaseRequestSubmit}
        requestId={editingPurchaseRequest?.id}
        initialData={editingPurchaseRequest}
      />
    </Layout>
  );
};

export default GroupDetail;
