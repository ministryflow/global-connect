import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { CalendarIcon, Plus, Trash2, Upload, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';

const childSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  birthday: z.date({ required_error: 'Birthday is required' }),
  grade: z.string().min(1, 'Grade is required'),
  is_part_of_church: z.boolean(),
  church_name: z.string().optional(),
  guardian_name: z.string().min(1, 'Guardian name is required'),
  guardian_phone: z.string().min(1, 'Guardian phone is required'),
  guardian_email: z.string().email('Invalid email').optional().or(z.literal('')),
  photo_file: z.any().optional(),
  observation_consent_file: z.any().optional(),
  agreement_consent_file: z.any().optional(),
  photo_consent_file: z.any().optional(),
  observation_consent_signed: z.boolean().refine((val) => val === true, 'Must be signed'),
  agreement_consent_signed: z.boolean().refine((val) => val === true, 'Must be signed'),
  photo_consent_signed: z.boolean().refine((val) => val === true, 'Must be signed'),
});

const applicationSchema = z.object({
  parent_first_name: z.string().min(1, 'First name is required'),
  parent_last_name: z.string().min(1, 'Last name is required'),
  parent_email: z.string().email('Invalid email'),
  parent_phone: z.string().min(1, 'Phone is required'),
  parent_address: z.string().optional(),
  has_spouse: z.boolean(),
  spouse_first_name: z.string().optional(),
  spouse_last_name: z.string().optional(),
  spouse_email: z.string().email('Invalid email').optional().or(z.literal('')),
  spouse_phone: z.string().optional(),
  site_id: z.string().min(1, 'Please select a site'),
  children: z.array(childSchema).min(1, 'At least one child is required'),
});

type ApplicationFormValues = z.infer<typeof applicationSchema>;

export default function Apply() {
  const { t, i18n } = useTranslation();
  const { siteSlug } = useParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [selectedSite, setSelectedSite] = useState<any>(null);

  const { data: sites } = useQuery({
    queryKey: ['public-sites'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sites')
        .select(`
          id, 
          name, 
          countries (
            id,
            name
          )
        `)
        .order('countries(name)', { ascending: true })
        .order('name', { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  // Find site by slug when siteSlug is provided
  useEffect(() => {
    if (siteSlug && sites) {
      // For now, we'll find by name since we haven't implemented slug storage yet
      // This will be replaced once we add slug field to database
      const site = sites.find(s => 
        s.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').trim('-') === siteSlug
      );
      setSelectedSite(site);
      
      if (site) {
        form.setValue('site_id', site.id);
      }
    }
  }, [siteSlug, sites]);

  const form = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      parent_first_name: '',
      parent_last_name: '',
      parent_email: '',
      parent_phone: '',
      parent_address: '',
      has_spouse: false,
      spouse_first_name: '',
      spouse_last_name: '',
      spouse_email: '',
      spouse_phone: '',
      site_id: '',
      children: [{
        first_name: '',
        last_name: '',
        birthday: undefined,
        grade: '',
        is_part_of_church: false,
        church_name: '',
        guardian_name: '',
        guardian_phone: '',
        guardian_email: '',
        observation_consent_signed: false,
        agreement_consent_signed: false,
        photo_consent_signed: false,
      }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'children',
  });

  const uploadFile = async (file: File, folder: string) => {
    const fileExt = file.name.split('.').pop();
    const fileName = `${folder}/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
    
    const { data, error } = await supabase.storage
      .from('application-files')
      .upload(fileName, file);

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from('application-files')
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const onSubmit = async (values: ApplicationFormValues) => {
    setIsSubmitting(true);
    try {
      // Create application
      const { data: application, error: appError } = await supabase
        .from('applications')
        .insert({
          parent_first_name: values.parent_first_name,
          parent_last_name: values.parent_last_name,
          parent_email: values.parent_email,
          parent_phone: values.parent_phone,
          parent_address: values.parent_address || null,
          spouse_first_name: values.has_spouse ? values.spouse_first_name : null,
          spouse_last_name: values.has_spouse ? values.spouse_last_name : null,
          spouse_email: values.has_spouse && values.spouse_email ? values.spouse_email : null,
          spouse_phone: values.has_spouse ? values.spouse_phone : null,
          site_id: values.site_id,
          language: i18n.language,
        })
        .select()
        .single();

      if (appError) throw appError;

      // Upload files and create children records
      for (const child of values.children) {
        let photoUrl = null;
        let observationConsentUrl = null;
        let agreementConsentUrl = null;
        let photoConsentUrl = null;

        if (child.photo_file && child.photo_file[0]) {
          photoUrl = await uploadFile(child.photo_file[0], 'photos');
        }
        if (child.observation_consent_file && child.observation_consent_file[0]) {
          observationConsentUrl = await uploadFile(child.observation_consent_file[0], 'consents');
        }
        if (child.agreement_consent_file && child.agreement_consent_file[0]) {
          agreementConsentUrl = await uploadFile(child.agreement_consent_file[0], 'consents');
        }
        if (child.photo_consent_file && child.photo_consent_file[0]) {
          photoConsentUrl = await uploadFile(child.photo_consent_file[0], 'consents');
        }

        const { error: childError } = await supabase
          .from('application_children')
          .insert({
            application_id: application.id,
            first_name: child.first_name,
            last_name: child.last_name,
            birthday: format(child.birthday, 'yyyy-MM-dd'),
            grade: child.grade,
            is_part_of_church: child.is_part_of_church,
            church_name: child.is_part_of_church ? child.church_name : null,
            guardian_name: child.guardian_name,
            guardian_phone: child.guardian_phone,
            guardian_email: child.guardian_email || null,
            photo_url: photoUrl,
            observation_consent_url: observationConsentUrl,
            agreement_consent_url: agreementConsentUrl,
            photo_consent_url: photoConsentUrl,
            observation_consent_signed: child.observation_consent_signed,
            agreement_consent_signed: child.agreement_consent_signed,
            photo_consent_signed: child.photo_consent_signed,
          });

        if (childError) throw childError;
      }

      toast.success(t('apply.successMessage'));
      setIsSuccess(true);
    } catch (error) {
      console.error('Error submitting application:', error);
      toast.error(t('apply.errorMessage'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-12 pb-12 text-center">
            <CheckCircle2 className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-2">{t('apply.thankYou')}</h1>
            <p className="text-muted-foreground">{t('apply.successDescription')}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/20 py-12 px-4">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex justify-end">
            <LanguageSwitcher />
          </div>
          <h1 className="text-4xl font-bold">
            {selectedSite ? 
              `Launch Club: ${selectedSite.name} Application` : 
              t('apply.title')
            }
          </h1>
          <p className="text-lg text-muted-foreground">
            {selectedSite ? 
              `Apply for programs at our ${selectedSite.countries?.name || ''} location` :
              t('apply.description')
            }
          </p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            {/* Site Selection - Only show if no siteSlug */}
            {!selectedSite && (
              <Card>
                <CardHeader>
                  <CardTitle>{t('apply.siteSelection')}</CardTitle>
                </CardHeader>
                <CardContent>
                  <FormField
                    control={form.control}
                    name="site_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('apply.selectSite')}</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={t('apply.selectSitePlaceholder')} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {sites?.map((site) => (
                              <SelectItem key={site.id} value={site.id}>
                                {site.name} - {site.countries?.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            )}

            {/* Selected Site Display - Only show if siteSlug */}
            {selectedSite && (
              <Card>
                <CardHeader>
                  <CardTitle>Program Location</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center space-x-4 p-4 bg-muted/20 rounded-lg">
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg">{selectedSite.name}</h3>
                      <p className="text-muted-foreground">
                        {selectedSite.countries?.name}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        Selected Location
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Parent Information */}
            <Card>
              <CardHeader>
                <CardTitle>{t('apply.parentInfo')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="parent_first_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('apply.firstName')}</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="parent_last_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('apply.lastName')}</FormLabel>
                        <FormControl>
                          <Input {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="parent_email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('apply.email')}</FormLabel>
                        <FormControl>
                          <Input {...field} type="email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="parent_phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('apply.phone')}</FormLabel>
                        <FormControl>
                          <Input {...field} type="tel" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="parent_address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('apply.address')}</FormLabel>
                      <FormControl>
                        <Textarea {...field} rows={2} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Spouse Information */}
            <Card>
              <CardHeader>
                <CardTitle>{t('apply.spouseInfo')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="has_spouse"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>{t('apply.addSpouse')}</FormLabel>
                      </div>
                    </FormItem>
                  )}
                />

                {form.watch('has_spouse') && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="spouse_first_name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.firstName')}</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="spouse_last_name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.lastName')}</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="spouse_email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.email')}</FormLabel>
                            <FormControl>
                              <Input {...field} type="email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="spouse_phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.phone')}</FormLabel>
                            <FormControl>
                              <Input {...field} type="tel" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Children Information */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold">{t('apply.childrenInfo')}</h2>
                <Button
                  type="button"
                  onClick={() => append({
                    first_name: '',
                    last_name: '',
                    birthday: undefined,
                    grade: '',
                    is_part_of_church: false,
                    church_name: '',
                    guardian_name: '',
                    guardian_phone: '',
                    guardian_email: '',
                    observation_consent_signed: false,
                    agreement_consent_signed: false,
                    photo_consent_signed: false,
                  })}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  {t('apply.addChild')}
                </Button>
              </div>

              {fields.map((field, index) => (
                <Card key={field.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{t('apply.child')} {index + 1}</CardTitle>
                      {fields.length > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => remove(index)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Basic Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name={`children.${index}.first_name`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.firstName')}</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`children.${index}.last_name`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.lastName')}</FormLabel>
                            <FormControl>
                              <Input {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name={`children.${index}.birthday`}
                        render={({ field }) => (
                          <FormItem className="flex flex-col">
                            <FormLabel>{t('apply.birthday')}</FormLabel>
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
                                    {field.value ? format(field.value, 'PPP') : <span>{t('apply.pickDate')}</span>}
                                    <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-auto p-0" align="start">
                                <Calendar
                                  mode="single"
                                  selected={field.value}
                                  onSelect={field.onChange}
                                  disabled={(date) => date > new Date() || date < new Date('1900-01-01')}
                                  initialFocus
                                  className="pointer-events-auto"
                                />
                              </PopoverContent>
                            </Popover>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`children.${index}.grade`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.grade')}</FormLabel>
                            <FormControl>
                              <Input {...field} placeholder="e.g., 5th Grade" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Church Info */}
                    <div className="space-y-4">
                      <FormField
                        control={form.control}
                        name={`children.${index}.is_part_of_church`}
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel>{t('apply.partOfChurch')}</FormLabel>
                            </div>
                          </FormItem>
                        )}
                      />

                      {form.watch(`children.${index}.is_part_of_church`) && (
                        <FormField
                          control={form.control}
                          name={`children.${index}.church_name`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('apply.churchName')}</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                    </div>

                    {/* Guardian Info */}
                    <div className="space-y-4">
                      <h4 className="font-semibold">{t('apply.guardianInfo')}</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField
                          control={form.control}
                          name={`children.${index}.guardian_name`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('apply.guardianName')}</FormLabel>
                              <FormControl>
                                <Input {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`children.${index}.guardian_phone`}
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>{t('apply.guardianPhone')}</FormLabel>
                              <FormControl>
                                <Input {...field} type="tel" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                      <FormField
                        control={form.control}
                        name={`children.${index}.guardian_email`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>{t('apply.guardianEmail')}</FormLabel>
                            <FormControl>
                              <Input {...field} type="email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* File Uploads */}
                    <div className="space-y-4">
                      <h4 className="font-semibold">{t('apply.uploads')}</h4>
                      
                      <FormField
                        control={form.control}
                        name={`children.${index}.photo_file`}
                        render={({ field: { onChange, value, ...field } }) => (
                          <FormItem>
                            <FormLabel>{t('apply.photo')}</FormLabel>
                            <FormControl>
                              <Input
                                type="file"
                                accept="image/*"
                                onChange={(e) => onChange(e.target.files)}
                                {...field}
                              />
                            </FormControl>
                            <FormDescription>{t('apply.photoDescription')}</FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>

                    {/* Consent Checkboxes */}
                    <div className="space-y-4 border-t pt-4">
                      <h4 className="font-semibold">{t('apply.consents')}</h4>
                      
                      <div className="space-y-3">
                        <FormField
                          control={form.control}
                          name={`children.${index}.observation_consent_signed`}
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                              <FormControl>
                                <Checkbox
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                />
                              </FormControl>
                              <div className="space-y-1 leading-none">
                                <FormLabel className="font-normal">{t('apply.observationConsent')}</FormLabel>
                                <FormMessage />
                              </div>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`children.${index}.observation_consent_file`}
                          render={({ field: { onChange, value, ...field } }) => (
                            <FormItem>
                              <FormControl>
                                <Input
                                  type="file"
                                  accept=".pdf,.doc,.docx,image/*"
                                  onChange={(e) => onChange(e.target.files)}
                                  {...field}
                                  className="text-sm"
                                />
                              </FormControl>
                              <FormDescription>{t('apply.uploadSigned')}</FormDescription>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`children.${index}.agreement_consent_signed`}
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                              <FormControl>
                                <Checkbox
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                />
                              </FormControl>
                              <div className="space-y-1 leading-none">
                                <FormLabel className="font-normal">{t('apply.agreementConsent')}</FormLabel>
                                <FormMessage />
                              </div>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`children.${index}.agreement_consent_file`}
                          render={({ field: { onChange, value, ...field } }) => (
                            <FormItem>
                              <FormControl>
                                <Input
                                  type="file"
                                  accept=".pdf,.doc,.docx,image/*"
                                  onChange={(e) => onChange(e.target.files)}
                                  {...field}
                                  className="text-sm"
                                />
                              </FormControl>
                              <FormDescription>{t('apply.uploadSigned')}</FormDescription>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`children.${index}.photo_consent_signed`}
                          render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                              <FormControl>
                                <Checkbox
                                  checked={field.value}
                                  onCheckedChange={field.onChange}
                                />
                              </FormControl>
                              <div className="space-y-1 leading-none">
                                <FormLabel className="font-normal">{t('apply.photoConsent')}</FormLabel>
                                <FormMessage />
                              </div>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name={`children.${index}.photo_consent_file`}
                          render={({ field: { onChange, value, ...field } }) => (
                            <FormItem>
                              <FormControl>
                                <Input
                                  type="file"
                                  accept=".pdf,.doc,.docx,image/*"
                                  onChange={(e) => onChange(e.target.files)}
                                  {...field}
                                  className="text-sm"
                                />
                              </FormControl>
                              <FormDescription>{t('apply.uploadSigned')}</FormDescription>
                            </FormItem>
                          )}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Submit Button */}
            <div className="flex justify-center">
              <Button type="submit" size="lg" disabled={isSubmitting}>
                {isSubmitting ? t('apply.submitting') : t('apply.submit')}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
