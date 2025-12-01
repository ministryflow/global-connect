import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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

const formSchema = z.object({
  name: z.string().min(1, 'Country name is required'),
  code: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

interface CountryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  country?: any;
}

export const CountryDialog = ({ open, onOpenChange, country }: CountryDialogProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      code: '',
    },
  });

  useEffect(() => {
    if (country) {
      form.reset({
        name: country.name,
        code: country.code || '',
      });
    } else {
      form.reset({
        name: '',
        code: '',
      });
    }
  }, [country, form]);

  const mutation = useMutation({
    mutationFn: async (data: FormData) => {
      const submitData = {
        name: data.name,
        code: data.code || null,
      };

      if (country?.id) {
        const { error } = await supabase
          .from('countries')
          .update(submitData)
          .eq('id', country.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('countries')
          .insert([submitData]);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['countries-with-sites'] });
      toast.success(
        country?.id
          ? t('settings.updateCountrySuccess')
          : t('settings.createCountrySuccess')
      );
      onOpenChange(false);
      form.reset();
    },
    onError: (error: any) => {
      toast.error(t('settings.saveCountryError') + ': ' + error.message);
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
            {country?.id ? t('settings.editCountry') : t('settings.addCountry')}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('settings.countryName')}</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="code"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('settings.countryCode')} (Optional)</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="e.g., US, UK, CA" />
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
