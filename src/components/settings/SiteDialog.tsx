import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const formSchema = z.object({
  name: z.string().min(1, 'Site name is required'),
  country_id: z.string().min(1, 'Country is required'),
  address: z.string().optional(),
  contact_email: z.string().email().optional().or(z.literal('')),
  contact_phone: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface SiteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  site?: any;
  countryId?: string;
}

export const SiteDialog = ({ open, onOpenChange, site, countryId }: SiteDialogProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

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

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      country_id: countryId || '',
      address: '',
      contact_email: '',
      contact_phone: '',
    },
  });

  useEffect(() => {
    if (site) {
      form.reset({
        name: site.name,
        country_id: site.country_id || '',
        address: site.address || '',
        contact_email: site.contact_email || '',
        contact_phone: site.contact_phone || '',
      });
    } else {
      form.reset({
        name: '',
        country_id: countryId || '',
        address: '',
        contact_email: '',
        contact_phone: '',
      });
    }
  }, [site, countryId, form]);

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      const submitData = {
        name: data.name,
        country_id: data.country_id,
        address: data.address || null,
        contact_email: data.contact_email || null,
        contact_phone: data.contact_phone || null,
        country: data.country_id, // Keep backward compatibility
      };

      if (site?.id) {
        const { error } = await supabase
          .from('sites')
          .update(submitData)
          .eq('id', site.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('sites')
          .insert([submitData]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['countries-with-sites'] });
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      toast.success(
        site?.id ? t('settings.updateSiteSuccess') : t('settings.createSiteSuccess')
      );
      onOpenChange(false);
      form.reset();
    },
    onError: (error: any) => {
      toast.error(t('settings.saveSiteError') + ': ' + error.message);
    },
  });

  const handleSubmit = (data: FormData) => {
    mutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {site?.id ? t('settings.editSite') : t('settings.addSite')}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            {/* Only show country selector when editing existing site or when countryId not provided */}
            {(site?.id || !countryId) && (
              <FormField
                control={form.control}
                name="country_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('settings.country')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {countries?.map((country) => (
                          <SelectItem key={country.id} value={country.id}>
                            {country.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('sites.name')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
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
                  <FormLabel>{t('sites.address')}</FormLabel>
                  <FormControl>
                    <Textarea {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="contact_email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('sites.contactEmail')}</FormLabel>
                  <FormControl>
                    <Input type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="contact_phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('sites.contactPhone')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
