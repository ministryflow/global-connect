import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const addMemberSchema = z.object({
  person_id: z.string().min(1, 'Please select a person'),
  role: z.enum(['member', 'leader']),
});

type AddMemberFormValues = z.infer<typeof addMemberSchema>;

interface AddMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: AddMemberFormValues) => Promise<void>;
  groupId: string;
  existingMemberIds: string[];
}

export function AddMemberDialog({ 
  open, 
  onOpenChange, 
  onSubmit, 
  groupId,
  existingMemberIds 
}: AddMemberDialogProps) {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<AddMemberFormValues>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: {
      person_id: '',
      role: 'member',
    },
  });

  // Fetch available people (not already in the group)
  const { data: availablePeople } = useQuery({
    queryKey: ['available-people', groupId, existingMemberIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('people')
        .select('id, first_name, last_name, email, is_child')
        .eq('status', 'active')
        .order('first_name', { ascending: true });
      
      if (error) throw error;

      // Filter out people who are already members
      return data?.filter(person => !existingMemberIds.includes(person.id)) || [];
    },
    enabled: open,
  });

  const handleSubmit = async (data: AddMemberFormValues) => {
    setIsSubmitting(true);
    try {
      await onSubmit(data);
      onOpenChange(false);
      form.reset();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Member to Group</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="person_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Person</FormLabel>
                  <Select onValueChange={(value) => {
                    field.onChange(value);
                    // Auto-assign role based on age
                    const selectedPerson = availablePeople?.find(p => p.id === value);
                    if (selectedPerson) {
                      form.setValue('role', selectedPerson.is_child ? 'member' : 'leader');
                    }
                  }} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a person" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {availablePeople && availablePeople.length > 0 ? (
                        availablePeople.map((person) => (
                          <SelectItem key={person.id} value={person.id}>
                            {person.first_name} {person.last_name}
                            {person.email && (
                              <span className="text-muted-foreground text-xs ml-2">
                                ({person.email})
                              </span>
                            )}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="no-people" disabled>
                          No available people
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="role"
              render={({ field }) => {
                const selectedPersonId = form.watch('person_id');
                const selectedPerson = availablePeople?.find(p => p.id === selectedPersonId);
                const isChild = selectedPerson?.is_child;
                
                return (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      defaultValue={field.value}
                      disabled={!!selectedPerson} // Disable when person is selected (auto-assigned)
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="member">Member</SelectItem>
                        {!isChild && <SelectItem value="leader">Leader</SelectItem>}
                      </SelectContent>
                    </Select>
                    {selectedPerson && (
                      <p className="text-sm text-muted-foreground">
                        {isChild ? 'Children are automatically assigned as members' : 'Adults are automatically assigned as leaders'}
                      </p>
                    )}
                    <FormMessage />
                  </FormItem>
                );
              }}
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={isSubmitting || !availablePeople || availablePeople.length === 0}>
                {isSubmitting ? 'Adding...' : 'Add Member'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
