import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { toast } from 'sonner';

const purchaseRequestSchema = z.object({
  item: z.string().min(1, 'Item name is required'),
  description: z.string().optional(),
  url: z.string().url('Please enter a valid URL').optional().or(z.literal('')),
  amount: z.number().min(0.01, 'Amount must be greater than 0'),
  category: z.string().min(1, 'Category is required'),
  justification: z.string().min(1, 'Justification is required'),
});

type PurchaseRequestFormData = z.infer<typeof purchaseRequestSchema>;

interface PurchaseRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  groupId: string;
  onSubmit: (data: PurchaseRequestFormData) => Promise<void>;
  requestId?: string;
  initialData?: Partial<PurchaseRequestFormData>;
}

const EXPENSE_CATEGORIES = [
  { value: 'supplies', label: 'Supplies & Materials' },
  { value: 'snacks', label: 'Snacks & Food' },
  { value: 'activities', label: 'Activity Materials' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'field_trips', label: 'Field Trips' },
  { value: 'guest_speakers', label: 'Guest Speakers' },
  { value: 'other', label: 'Other' },
];

export const PurchaseRequestDialog = ({
  open,
  onOpenChange,
  groupId,
  onSubmit,
  requestId,
  initialData,
}: PurchaseRequestDialogProps) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<PurchaseRequestFormData>({
    resolver: zodResolver(purchaseRequestSchema),
    defaultValues: {
      item: '',
      description: '',
      url: '',
      amount: 0,
      category: '',
      justification: '',
    },
  });

  useEffect(() => {
    if (initialData) {
      form.reset({
        item: initialData.item || '',
        description: initialData.description || '',
        url: initialData.url || '',
        amount: initialData.amount || 0,
        category: initialData.category || '',
        justification: initialData.justification || '',
      });
    } else {
      form.reset({
        item: '',
        description: '',
        url: '',
        amount: 0,
        category: '',
        justification: '',
      });
    }
  }, [initialData, form]);

  const handleSubmit = async (data: PurchaseRequestFormData) => {
    setIsSubmitting(true);
    try {
      await onSubmit(data);
      form.reset();
      onOpenChange(false);
      toast.success(requestId ? 'Purchase request updated successfully' : 'Purchase request submitted successfully');
    } catch (error) {
      toast.error('Failed to submit purchase request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {requestId ? 'Edit Purchase Request' : 'New Purchase Request'}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="item"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Name</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Enter item name" />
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
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      {...field} 
                      placeholder="Optional description"
                      rows={2}
                    />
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
                  <FormLabel>Item URL (Optional)</FormLabel>
                  <FormControl>
                    <Input 
                      {...field} 
                      type="url"
                      placeholder="https://example.com/product-link"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount ($)</FormLabel>
                    <FormControl>
                      <Input 
                        {...field}
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="category"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {EXPENSE_CATEGORIES.map((category) => (
                          <SelectItem key={category.value} value={category.value}>
                            {category.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="justification"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Justification</FormLabel>
                  <FormControl>
                    <Textarea 
                      {...field} 
                      placeholder="Explain why this purchase is needed"
                      rows={3}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : (requestId ? 'Update Request' : 'Submit Request')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};