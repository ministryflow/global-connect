import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Upload, X, Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useNavigate } from 'react-router-dom';
import { usePermissions } from '@/hooks/usePermissions';

const formSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be less than 100 characters'),
  site_id: z.string().uuid('Please select a site'),
  grade_level: z.string().trim().min(1, 'Grade level is required').max(50, 'Grade level must be less than 50 characters'),
  meeting_days: z.string().trim().min(1, 'Meeting days are required').max(100, 'Meeting days must be less than 100 characters'),
  meeting_time: z.string().min(1, 'Meeting time is required'),
  timezone: z.string().min(1, 'Timezone is required'),
  is_open: z.boolean(),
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

interface GroupSettingsFormProps {
  groupId: string;
  initialData?: any;
}

export const GroupSettingsForm = ({ groupId, initialData }: GroupSettingsFormProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: permissions } = usePermissions();
  const [selectedCountryId, setSelectedCountryId] = useState<string>('');
  
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      site_id: '',
      grade_level: '',
      meeting_days: '',
      meeting_time: '',
      timezone: 'America/New_York',
      is_open: true,
    },
  });

  const { data: countries } = useQuery({
    queryKey: ['countries'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('countries')
        .select('id, name')
        .order('name');
      if (error) throw error;
      return data;
    },
  });

  const { data: sites } = useQuery({
    queryKey: ['sites', selectedCountryId],
    queryFn: async () => {
      if (!selectedCountryId) return [];
      const { data, error } = await supabase
        .from('sites')
        .select('id, name, country_id')
        .eq('country_id', selectedCountryId)
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!selectedCountryId,
  });

  // Combined initialization effect
  useEffect(() => {
    if (!initialData) return;
    
    // Initialize form values
    form.reset({
      name: initialData.name,
      site_id: initialData.site_id,
      grade_level: initialData.grade_level,
      meeting_days: initialData.meeting_days,
      meeting_time: initialData.meeting_time,
      timezone: initialData.timezone || 'America/New_York',
      is_open: initialData.is_open ?? true,
    });

    // Set image preview if exists
    if (initialData.image_url) {
      setImagePreview(initialData.image_url);
    }

    // Set selectedCountryId from the initial data
    if (initialData?.sites?.country_id) {
      setSelectedCountryId(initialData.sites.country_id);
    } else if (initialData?.site_id) {
      // Fallback: fetch country_id for the site if not provided in initialData
      supabase
        .from('sites')
        .select('country_id')
        .eq('id', initialData.site_id)
        .single()
        .then(({ data, error }) => {
          if (data?.country_id) {
            setSelectedCountryId(data.country_id);
          }
        });
    }
  }, [initialData]); // Removed form dependency to avoid re-runs

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }
      // Validate file size (5MB max)
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Image must be less than 5MB');
        return;
      }
      
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageRemove = () => {
    setImageFile(null);
    setImagePreview('');
  };

  const uploadImage = async (): Promise<string | null> => {
    if (!imageFile) return null;

    setUploading(true);
    try {
      const fileExt = imageFile.name.split('.').pop();
      const fileName = `${groupId}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('group-images')
        .upload(filePath, imageFile, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('group-images')
        .getPublicUrl(filePath);

      return data.publicUrl;
    } catch (error: any) {
      toast.error('Failed to upload image: ' + error.message);
      throw error;
    } finally {
      setUploading(false);
    }
  };


  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      let imageUrl = imagePreview;

      // Upload image if there's a new file
      if (imageFile) {
        imageUrl = await uploadImage() || imageUrl;
      }

      const payload = {
        name: data.name.trim(),
        site_id: data.site_id,
        grade_level: data.grade_level.trim(),
        meeting_days: data.meeting_days.trim(),
        meeting_time: data.meeting_time,
        timezone: data.timezone,
        is_open: data.is_open,
        image_url: imageUrl || null,
      };

      const { error } = await supabase
        .from('groups')
        .update(payload)
        .eq('id', groupId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-detail', groupId] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Group updated successfully');
    },
    onError: (error: any) => {
      toast.error('Failed to update group: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('groups')
        .delete()
        .eq('id', groupId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('Group deleted successfully');
      navigate('/groups');
    },
    onError: (error: any) => {
      toast.error('Failed to delete group: ' + error.message);
    },
  });

  const handleSubmit = (data: FormData) => {
    mutation.mutate(data);
  };

  const handleDelete = () => {
    deleteMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Group Details</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              {/* Image Upload Section */}
              <div className="flex flex-col items-center gap-4 p-6 border rounded-lg bg-muted/30">
                <div className="w-48 h-32 rounded-lg border-2 border-dashed border-muted-foreground/25 overflow-hidden bg-muted flex items-center justify-center">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Group image" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-4xl font-bold text-muted-foreground/30">
                      {form.watch('name')?.[0] || 'G'}
                    </div>
                  )}
                </div>
                
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => document.getElementById('group-image-upload')?.click()}
                    disabled={uploading}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    {imagePreview ? 'Change Image' : 'Upload Image'}
                  </Button>
                  {imagePreview && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleImageRemove}
                      disabled={uploading}
                    >
                      <X className="h-4 w-4 mr-2" />
                      Remove
                    </Button>
                  )}
                  <input
                    id="group-image-upload"
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  JPG, PNG, or WEBP. Max 5MB.
                </p>
              </div>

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

              <div className="space-y-2">
                <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  Country
                </label>
                <Select 
                  onValueChange={(value) => {
                    // Only update if we have a valid value (prevent clearing on initialization)
                    if (value && value.trim() !== '') {
                      setSelectedCountryId(value);
                      form.setValue('site_id', ''); // Clear site when country changes
                    }
                  }} 
                  value={selectedCountryId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries?.map((country) => (
                      <SelectItem key={country.id} value={country.id}>
                        {country.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <FormField
                control={form.control}
                name="site_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('groups.site')}</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        // Only update if we have a valid value (prevent clearing on initialization)
                        if (value && value.trim() !== '') {
                          field.onChange(value);
                        }
                      }} 
                      value={field.value}
                      disabled={!selectedCountryId}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={selectedCountryId ? "Select a site" : "Select a country first"} />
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
                    <FormDescription>
                      Event times will be displayed in this timezone
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="is_open"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">
                        Group Status
                      </FormLabel>
                      <FormDescription>
                        When closed, this group will not accept new members
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={mutation.isPending}>
                  {mutation.isPending ? t('common.saving') : t('common.save')}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      {/* Danger Zone - Only show for site leaders and above */}
      {permissions && (permissions.isSiteLeader || permissions.isCountryLeader || permissions.isMasterAdmin) && (
        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="text-destructive">Danger Zone</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <h4 className="font-medium mb-2">Delete Group</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  Permanently delete this group and all its data. This action cannot be undone.
                </p>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" disabled={deleteMutation.isPending}>
                      <Trash2 className="h-4 w-4 mr-2" />
                      {deleteMutation.isPending ? 'Deleting...' : 'Delete Group'}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete the group "{initialData?.name}" 
                        and all associated data including:
                        <ul className="list-disc list-inside mt-2 space-y-1">
                          <li>All members and their group membership records</li>
                          <li>All events and attendance records</li>
                          <li>All resources and materials</li>
                          <li>All purchase requests</li>
                          <li>Group settings and configuration</li>
                        </ul>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction 
                        onClick={handleDelete}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Yes, delete group permanently
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};