import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useMutation, useQueryClient } from '@tanstack/react-query';

const resourceSchema = z.object({
  name: z.string().min(1, 'Resource name is required'),
  url: z.string().url('Must be a valid URL'),
  description: z.string().optional(),
  event_id: z.string().optional(),
});

type ResourceFormValues = z.infer<typeof resourceSchema>;

interface ResourceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: string;
  resourceId?: string;
  initialData?: {
    name: string;
    url: string;
    description?: string;
    event_id?: string;
  };
  events: Array<{ id: string; title: string; event_date: string }>;
}

export function ResourceDialog({
  open,
  onOpenChange,
  groupId,
  resourceId,
  initialData,
  events,
}: ResourceDialogProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<ResourceFormValues>({
    resolver: zodResolver(resourceSchema),
    defaultValues: {
      name: initialData?.name || '',
      url: initialData?.url || '',
      description: initialData?.description || '',
      event_id: initialData?.event_id || '',
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (values: ResourceFormValues) => {
      const resourceData = {
        name: values.name,
        url: values.url,
        description: values.description || null,
        event_id: values.event_id && values.event_id !== 'none' ? values.event_id : null,
        group_id: groupId,
      };

      if (resourceId) {
        const { error } = await supabase
          .from('resources')
          .update(resourceData)
          .eq('id', resourceId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('resources')
          .insert(resourceData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['group-resources', groupId] });
      toast.success(resourceId ? t('resources.updateSuccess') : t('resources.createSuccess'));
      onOpenChange(false);
      form.reset();
    },
    onError: (error: Error) => {
      console.error('Error saving resource:', error);
      toast.error(t('resources.saveError'));
    },
  });

  const handleSubmit = async (values: ResourceFormValues) => {
    setIsSubmitting(true);
    await saveMutation.mutateAsync(values);
    setIsSubmitting(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {resourceId ? t('resources.editResource') : t('resources.addResource')}
          </DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('resources.name')}</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={t('resources.namePlaceholder')} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('resources.url')}</FormLabel>
                  <FormControl>
                    <Input {...field} type="url" placeholder="https://example.com" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('resources.description')}</FormLabel>
                  <FormControl>
                    <Textarea {...field} placeholder={t('resources.descriptionPlaceholder')} rows={3} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="event_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('resources.linkedEvent')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('resources.selectEvent')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">{t('resources.noEvent')}</SelectItem>
                      {events.map((event) => (
                        <SelectItem key={event.id} value={event.id}>
                          {event.title} - {new Date(event.event_date).toLocaleDateString()}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t('common.saving') : t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
