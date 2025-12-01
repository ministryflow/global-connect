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
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ArrowLeft, ShieldCheck, Upload, X } from 'lucide-react';
import { PermissionsDialog } from '@/components/people/PermissionsDialog';
import { AppAccessDialog } from '@/components/people/AppAccessDialog';
import { HouseholdDialog } from '@/components/people/HouseholdDialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const formSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  is_child: z.boolean().default(false),
  gender: z.enum(['male', 'female']).optional(),
  birthday: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  address: z.string().optional(),
  household_id: z.string().optional(),
  status: z.enum(['active', 'inactive', 'former']).default('active'),
  photo_consent: z.boolean().default(false),
  agreement_consent: z.boolean().default(false),
  observation_consent: z.boolean().default(false),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

const PersonForm = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [hasAppAccess, setHasAppAccess] = useState(false);
  const [appEmail, setAppEmail] = useState('');
  const [appRole, setAppRole] = useState('');
  const [appSiteId, setAppSiteId] = useState('');
  const [appCountryIds, setAppCountryIds] = useState<string[]>([]);
  const [appPhone, setAppPhone] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [uploading, setUploading] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      first_name: '',
      last_name: '',
      is_child: false,
      gender: undefined,
      birthday: '',
      phone: '',
      email: '',
      address: '',
      household_id: '',
      status: 'active',
      photo_consent: false,
      agreement_consent: false,
      observation_consent: false,
      notes: '',
    },
  });

  const isChild = form.watch('is_child');

  // Check if current user is master_admin
  const { data: currentUserRole } = useQuery({
    queryKey: ['current-user-role', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const isMasterAdmin = currentUserRole?.role === 'master_admin';

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: households } = useQuery({
    queryKey: ['households'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('households')
        .select('*')
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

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
    enabled: !!user && isMasterAdmin,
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
    enabled: !!user && isMasterAdmin,
  });

  const { data: person } = useQuery({
    queryKey: ['person', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('people')
        .select(`
          *,
          profiles!people_user_id_fkey (
            id,
            email,
            user_roles (role),
            user_sites (site_id, phone)
          )
        `)
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  const { data: personGroups } = useQuery({
    queryKey: ['person-groups', id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from('person_groups')
        .select(`
          role,
          groups (
            id,
            name,
            grade_level,
            meeting_days,
            meeting_time
          )
        `)
        .eq('person_id', id);
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  const { data: householdData } = useQuery({
    queryKey: ['person-household', id, person?.household_id],
    queryFn: async () => {
      if (!id || !person?.household_id) return null;
      const { data, error } = await supabase
        .from('households')
        .select(`
          *,
          people (
            id,
            first_name,
            last_name,
            is_child,
            email,
            phone
          )
        `)
        .eq('id', person.household_id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user && !!person?.household_id,
  });

  useEffect(() => {
    if (person) {
      form.reset({
        first_name: person.first_name,
        last_name: person.last_name,
        is_child: person.is_child,
        gender: person.gender as 'male' | 'female' | undefined,
        birthday: person.birthday || '',
        phone: person.phone || '',
        email: person.email || '',
        address: person.address || '',
        household_id: person.household_id || '',
        status: person.status,
        photo_consent: person.photo_consent || false,
        agreement_consent: person.agreement_consent || false,
        observation_consent: person.observation_consent || false,
        notes: person.notes || '',
      });

      // Set photo preview if exists
      if (person.photo_url) {
        setPhotoPreview(person.photo_url);
      }

      if (person.user_id && person.profiles) {
        setHasAppAccess(true);
        setAppEmail(person.profiles.email || '');
        const role = person.profiles.user_roles?.[0]?.role || '';
        setAppRole(role);
        const siteId = person.profiles.user_sites?.[0]?.site_id || '';
        setAppSiteId(siteId);
        const phone = person.profiles.user_sites?.[0]?.phone || '';
        setAppPhone(phone);
        
        // Fetch country assignments separately
        if (person.user_id && role === 'country_leader') {
          supabase
            .from('user_countries')
            .select('country_id')
            .eq('user_id', person.user_id)
            .then(({ data }) => {
              if (data) {
                setAppCountryIds(data.map(uc => uc.country_id));
              }
            });
        }
      }
    }
  }, [person, form]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePhotoRemove = () => {
    setPhotoFile(null);
    setPhotoPreview('');
  };

  const uploadPhoto = async (personId: string): Promise<string | null> => {
    if (!photoFile) return null;

    setUploading(true);
    try {
      const fileExt = photoFile.name.split('.').pop();
      const fileName = `${personId}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('profile-photos')
        .upload(filePath, photoFile, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage
        .from('profile-photos')
        .getPublicUrl(filePath);

      return data.publicUrl;
    } catch (error: any) {
      toast.error('Failed to upload photo: ' + error.message);
      throw error;
    } finally {
      setUploading(false);
    }
  };

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      let photoUrl = photoPreview;

      // Upload photo first if there's a new file
      let personId = id;
      
      // If creating new person, we need to create it first to get the ID
      if (!id && photoFile) {
        const tempData = {
          first_name: data.first_name,
          last_name: data.last_name,
          is_child: data.is_child,
          gender: data.gender || null,
          birthday: data.birthday || null,
          phone: data.phone || null,
          email: data.email || null,
          address: data.address || null,
          household_id: data.household_id || null,
          status: data.status,
          photo_consent: data.photo_consent,
          agreement_consent: data.agreement_consent,
          observation_consent: data.observation_consent,
          notes: data.notes || null,
        };

        const { data: newPerson, error } = await supabase
          .from('people')
          .insert([tempData])
          .select()
          .single();
        if (error) throw error;
        personId = newPerson.id;
      }

      // Upload photo if there's a new file
      if (photoFile && personId) {
        photoUrl = await uploadPhoto(personId) || photoUrl;
      }

      const submitData = {
        first_name: data.first_name,
        last_name: data.last_name,
        is_child: data.is_child,
        gender: data.gender || null,
        birthday: data.birthday || null,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        household_id: data.household_id || null,
        status: data.status,
        photo_consent: data.photo_consent,
        agreement_consent: data.agreement_consent,
        observation_consent: data.observation_consent,
        notes: data.notes || null,
        photo_url: photoUrl || null,
      };

      if (id) {
        const { error } = await supabase
          .from('people')
          .update(submitData)
          .eq('id', id);
        if (error) throw error;
      } else if (!personId) {
        // Create person if not already created
        const { data: newPerson, error } = await supabase
          .from('people')
          .insert([submitData])
          .select()
          .single();
        if (error) throw error;
        personId = newPerson.id;
      } else {
        // Update the person we created earlier with the photo URL
        const { error } = await supabase
          .from('people')
          .update({ photo_url: photoUrl })
          .eq('id', personId);
        if (error) throw error;
      }

      return personId;
    },
    onSuccess: async (personId) => {
      // Handle app access after person is created/updated
      if (isMasterAdmin && hasAppAccess && appRole) {
        await handleAppAccessUpdate(personId);
      } else if (isMasterAdmin && !hasAppAccess && person?.user_id) {
        // Revoke app access
        await handleRevokeAccess();
      }
      
      queryClient.invalidateQueries({ queryKey: ['people'] });
      toast.success(id ? t('people.updateSuccess') : t('people.createSuccess'));
      navigate('/people');
    },
    onError: (error) => {
      toast.error(t('people.saveError') + ': ' + error.message);
    },
  });

  const handleAppAccessUpdate = async (personId: string) => {
    try {
      if (person?.user_id) {
        // Update existing user role
        const { data, error } = await supabase.functions.invoke('update-user-role', {
          body: {
            user_id: person.user_id,
            new_role: appRole,
            site_id: appRole === 'site_leader' ? appSiteId : undefined,
            phone: appRole === 'site_leader' ? appPhone : undefined,
            country_ids: appRole === 'country_leader' ? appCountryIds : undefined,
          },
        });

        if (error) throw new Error(error.message);
        if (data?.error) throw new Error(data.error);
      } else {
        // Create new user
        if (!appEmail) {
          throw new Error('Email is required for app access');
        }

        const { data, error } = await supabase.functions.invoke('create-user', {
          body: {
            email: appEmail,
            full_name: `${form.getValues('first_name')} ${form.getValues('last_name')}`,
            role: appRole,
            site_id: appRole === 'site_leader' ? appSiteId : undefined,
            phone: appRole === 'site_leader' ? appPhone : undefined,
            country_ids: appRole === 'country_leader' ? appCountryIds : undefined,
          },
        });

        if (error) throw new Error(error.message);
        if (data?.error) throw new Error(data.error);

        // Link the new user to the person
        if (data?.user_id) {
          const { error: linkError } = await supabase
            .from('people')
            .update({ user_id: data.user_id })
            .eq('id', personId);

          if (linkError) throw linkError;
        }
      }
    } catch (error: any) {
      toast.error('Failed to manage app access: ' + error.message);
      throw error;
    }
  };

  const handleRevokeAccess = async () => {
    if (!person?.user_id) return;

    try {
      const { data, error } = await supabase.functions.invoke('delete-user', {
        body: { user_id: person.user_id },
      });

      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      // Unlink user from person
      const { error: unlinkError } = await supabase
        .from('people')
        .update({ user_id: null })
        .eq('id', person.id);

      if (unlinkError) throw unlinkError;
    } catch (error: any) {
      toast.error('Failed to revoke app access: ' + error.message);
      throw error;
    }
  };

  const handleSubmit = (data: FormData) => {
    mutation.mutate(data);
  };

  if (loading || !user) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/people')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-3xl font-bold text-foreground">
              {id ? t('people.editPerson') : t('people.addPerson')}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <PermissionsDialog form={form} isChild={isChild} />
            <AppAccessDialog
              isChild={isChild}
              isMasterAdmin={isMasterAdmin}
              hasAppAccess={hasAppAccess}
              setHasAppAccess={setHasAppAccess}
              appEmail={appEmail}
              setAppEmail={setAppEmail}
              appRole={appRole}
              setAppRole={setAppRole}
              appSiteId={appSiteId}
              setAppSiteId={setAppSiteId}
              appCountryIds={appCountryIds}
              setAppCountryIds={setAppCountryIds}
              appPhone={appPhone}
              setAppPhone={setAppPhone}
              sites={sites}
              countries={countries}
              hasExistingUser={!!person?.user_id}
              isCurrentUser={person?.user_id === user?.id}
            />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Groups and Household Column */}
          {id && (
            <div className="lg:col-span-1 space-y-6">
              {/* Groups Section */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">{t('people.groups')}</CardTitle>
                </CardHeader>
                <CardContent>
                  {personGroups && personGroups.length > 0 ? (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {personGroups.map((pg) => (
                        <div key={pg.groups.id} className="rounded-lg border p-2 space-y-1">
                          <div className="font-medium text-sm">{pg.groups.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {pg.groups.grade_level} • {pg.groups.meeting_days}
                          </div>
                          <div className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold">
                            {pg.role === 'leader' ? 'Leader' : 'Member'}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t('people.noGroups')}</p>
                  )}
                </CardContent>
              </Card>

              {/* Household Section */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">{t('people.household')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {householdData ? (
                    <>
                      <div className="rounded-lg border p-3 space-y-2">
                        <div className="font-medium text-sm">{householdData.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {householdData.people.length} {householdData.people.length === 1 ? 'member' : 'members'}
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <Label className="text-xs font-semibold">{t('people.householdMembers')}</Label>
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {householdData.people
                            .filter((p: any) => p.id !== id)
                            .map((member: any) => (
                              <div 
                                key={member.id} 
                                className="rounded border p-2 hover:bg-accent cursor-pointer transition-colors"
                                onClick={() => navigate(`/people/${member.id}/edit`)}
                              >
                                <div className="text-sm font-medium">
                                  {member.first_name} {member.last_name}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {member.is_child ? 'Child' : 'Adult'}
                                  {member.email && ` • ${member.email}`}
                                </div>
                              </div>
                            ))}
                          {householdData.people.length === 1 && (
                            <p className="text-xs text-muted-foreground">No other members</p>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not part of a household</p>
                  )}
                  
                  <HouseholdDialog
                    personId={id}
                    currentHouseholdId={person?.household_id || null}
                    households={households}
                    householdData={householdData}
                    onHouseholdChange={(householdId) => {
                      form.setValue('household_id', householdId);
                    }}
                  />
                </CardContent>
              </Card>
            </div>
          )}

          {/* Form Column */}
          <Card className={id ? "lg:col-span-2" : "lg:col-span-3"}>
            <CardHeader>
              <CardTitle>{id ? t('people.editPerson') : t('people.addPerson')}</CardTitle>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                {/* Photo Upload Section */}
                <div className="flex flex-col items-center gap-4 p-6 border rounded-lg bg-muted/30">
                  <Avatar className="h-32 w-32">
                    {photoPreview ? (
                      <AvatarImage src={photoPreview} alt="Profile photo" />
                    ) : (
                      <AvatarFallback className="text-4xl">
                        {form.watch('first_name')?.[0]}{form.watch('last_name')?.[0]}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById('photo-upload')?.click()}
                      disabled={uploading}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      {photoPreview ? 'Change Photo' : 'Upload Photo'}
                    </Button>
                    {photoPreview && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handlePhotoRemove}
                        disabled={uploading}
                      >
                        <X className="h-4 w-4 mr-2" />
                        Remove
                      </Button>
                    )}
                    <input
                      id="photo-upload"
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    JPG, PNG, or WEBP. Max 5MB.
                  </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="first_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('people.firstName')}</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="last_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('people.lastName')}</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <FormField
                    control={form.control}
                    name="gender"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('people.gender')}</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={t('people.selectGender')} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="male">{t('people.male')}</SelectItem>
                            <SelectItem value="female">{t('people.female')}</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="birthday"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('people.birthday')}
                          {isChild && <span className="text-destructive ml-1">*</span>}
                        </FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('people.phone')}</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('people.email')}</FormLabel>
                      <FormControl>
                        <Input type="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('people.address')}</FormLabel>
                      <FormControl>
                        <Textarea {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('people.status')}</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="active">{t('people.statusActive')}</SelectItem>
                            <SelectItem value="inactive">{t('people.statusInactive')}</SelectItem>
                            <SelectItem value="former">{t('people.statusFormer')}</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="is_child"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">{t('people.isChild')}</FormLabel>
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
                </div>


                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('people.notes')}</FormLabel>
                      <FormControl>
                        <Textarea {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex gap-4">
                  <Button type="button" variant="outline" onClick={() => navigate('/people')}>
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
      </div>
    </Layout>
  );
};

export default PersonForm;
