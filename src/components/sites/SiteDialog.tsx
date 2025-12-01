import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import type { Tables } from '@/integrations/supabase/types';

type Site = Tables<'sites'>;

const siteSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be less than 100 characters'),
  country: z.string().trim().min(1, 'Country is required').max(100, 'Country must be less than 100 characters'),
  address: z.string().trim().max(255, 'Address must be less than 255 characters').optional().nullable(),
  contact_email: z.string().trim().email('Invalid email address').max(255, 'Email must be less than 255 characters').optional().nullable().or(z.literal('')),
  contact_phone: z.string().trim().max(50, 'Phone must be less than 50 characters').optional().nullable(),
});

type SiteFormData = z.infer<typeof siteSchema>;

interface SiteDialogProps {
  site?: Site | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const SiteDialog = ({ site, open, onOpenChange }: SiteDialogProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<SiteFormData>({
    resolver: zodResolver(siteSchema),
    defaultValues: {
      name: '',
      country: '',
      address: '',
      contact_email: '',
      contact_phone: '',
    },
  });

  useEffect(() => {
    if (site) {
      form.reset({
        name: site.name,
        country: site.country,
        address: site.address || '',
        contact_email: site.contact_email || '',
        contact_phone: site.contact_phone || '',
      });
    } else {
      form.reset({
        name: '',
        country: '',
        address: '',
        contact_email: '',
        contact_phone: '',
      });
    }
  }, [site, form]);

  const createMutation = useMutation({
    mutationFn: async (data: SiteFormData) => {
      const { error } = await supabase.from('sites').insert([{
        name: data.name,
        country: data.country,
        address: data.address || null,
        contact_email: data.contact_email || null,
        contact_phone: data.contact_phone || null,
      }]);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      toast.success(t('common.success'));
      onOpenChange(false);
      form.reset();
    },
    onError: (error) => {
      toast.error(error.message || t('common.error'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: SiteFormData) => {
      if (!site) return;
      const { error } = await supabase
        .from('sites')
        .update({
          name: data.name,
          country: data.country,
          address: data.address || null,
          contact_email: data.contact_email || null,
          contact_phone: data.contact_phone || null,
        })
        .eq('id', site.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      toast.success(t('common.success'));
      onOpenChange(false);
    },
    onError: (error) => {
      toast.error(error.message || t('common.error'));
    },
  });

  const onSubmit = async (data: SiteFormData) => {
    setIsSubmitting(true);
    try {
      if (site) {
        await updateMutation.mutateAsync(data);
      } else {
        await createMutation.mutateAsync(data);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{site ? t('sites.editSite') : t('sites.addSite')}</DialogTitle>
          <DialogDescription>
            {site ? 'Update the site information below.' : 'Add a new site to the system.'}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('sites.name')}</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter site name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="country"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('sites.country')}</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter country" {...field} />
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
                    <Input placeholder="Enter address (optional)" {...field} value={field.value || ''} />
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
                    <Input type="email" placeholder="Enter contact email (optional)" {...field} value={field.value || ''} />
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
                    <Input placeholder="Enter contact phone (optional)" {...field} value={field.value || ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t('common.loading') : t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
