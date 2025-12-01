import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const formSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  site_id: z.string().uuid('Please select a site'),
  assigned_user_id: z.string().uuid().optional().nullable(),
  grade_level: z.string().min(1, 'Grade level is required').max(50),
  meeting_days: z.string().min(1, 'Meeting days are required').max(100),
  meeting_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  timezone: z.string().min(1, 'Timezone is required'),
});

const TIMEZONES = [
  // United States
  { value: 'America/New_York', label: 'Eastern Time (US)' },
  { value: 'America/Chicago', label: 'Central Time (US)' },
  { value: 'America/Denver', label: 'Mountain Time (US)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (US)' },
  { value: 'America/Anchorage', label: 'Alaska Time (US)' },
  { value: 'Pacific/Honolulu', label: 'Hawaii Time (US)' },
  // Honduras
  { value: 'America/Tegucigalpa', label: 'Honduras Time' },
  // Philippines
  { value: 'Asia/Manila', label: 'Philippines Time' },
];

type FormData = z.infer<typeof formSchema>;

const GroupForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const isEditing = !!id;

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      site_id: '',
      assigned_user_id: null,
      grade_level: '',
      meeting_days: '',
      meeting_time: '',
      timezone: 'America/New_York',
    },
  });

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: sites } = useQuery({
    queryKey: ['sites'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sites')
        .select('id, name')
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: mentors } = useQuery({
    queryKey: ['available-mentors'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          user_roles!inner(role)
        `)
        .in('user_roles.role', ['mentor', 'site_leader'])
        .order('full_name');
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: group, isLoading } = useQuery({
    queryKey: ['group', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('groups')
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  useEffect(() => {
    if (group) {
      form.reset({
        name: group.name,
        site_id: group.site_id,
        assigned_user_id: (group as any).assigned_user_id || null,
        grade_level: group.grade_level,
        meeting_days: group.meeting_days,
        meeting_time: group.meeting_time,
        timezone: (group as any).timezone || 'America/New_York',
      });
    }
  }, [group, form]);

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      const payload = {
        name: data.name,
        site_id: data.site_id,
        assigned_user_id: data.assigned_user_id === 'null' ? null : data.assigned_user_id,
        grade_level: data.grade_level,
        meeting_days: data.meeting_days,
        meeting_time: data.meeting_time,
        timezone: data.timezone,
      };

      if (isEditing) {
        const { error } = await supabase
          .from('groups')
          .update(payload)
          .eq('id', id);
        if (error) throw error;
        return { id }; // Return existing ID for editing
      } else {
        const { data: result, error } = await supabase
          .from('groups')
          .insert([payload])
          .select('id')
          .single();
        if (error) throw error;
        return result; // Return the new group with ID
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success(isEditing ? 'Group updated successfully' : 'Group created successfully');
      
      if (isEditing) {
        navigate('/groups');
      } else {
        // Navigate to the new group's details page
        navigate(`/groups/${result.id}`);
      }
    },
    onError: (error: any) => {
      toast.error(`Failed to ${isEditing ? 'update' : 'create'} group: ` + error.message);
    },
  });

  const handleSubmit = (data: FormData) => {
    mutation.mutate(data);
  };

  if (loading || !user || (isEditing && isLoading)) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/groups')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-3xl font-bold text-foreground">
            {isEditing ? t('groups.editGroup') : t('groups.addGroup')}
          </h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{isEditing ? 'Edit Group Details' : 'New Group Details'}</CardTitle>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('groups.name')}</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="site_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('groups.site')}</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a site" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {sites?.map((site) => (
                            <SelectItem key={site.id} value={site.id}>
                              {site.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assigned_user_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('groups.mentor')}</FormLabel>
                      <Select 
                        onValueChange={field.onChange} 
                        value={field.value || undefined}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a mentor (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="null">None</SelectItem>
                          {mentors?.map((mentor) => (
                            <SelectItem key={mentor.id} value={mentor.id}>
                              {mentor.full_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="grade_level"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('groups.gradeLevel')}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="e.g., 3-5, K-2" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="meeting_days"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('groups.meetingDays')}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="e.g., Monday, Wednesday" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="meeting_time"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('groups.meetingTime')}</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="14:30" type="time" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Timezone</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select timezone" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {TIMEZONES.map((tz) => (
                            <SelectItem key={tz.value} value={tz.value}>
                              {tz.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => navigate('/groups')}>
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
      </div>
    </Layout>
  );
};

export default GroupForm;
