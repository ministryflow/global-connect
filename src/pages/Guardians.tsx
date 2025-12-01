import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const Guardians = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [guardianToDelete, setGuardianToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: guardians, isLoading } = useQuery({
    queryKey: ['guardians'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('guardians')
        .select(`
          *,
          sites (name)
        `)
        .order('last_name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });


  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('guardians')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['guardians'] });
      toast.success('Guardian deleted successfully');
      setDeleteDialogOpen(false);
      setGuardianToDelete(null);
    },
    onError: (error) => {
      toast.error('Failed to delete guardian: ' + error.message);
    },
  });

  const handleEdit = (id: string) => {
    navigate(`/guardians/${id}/edit`);
  };

  const handleAdd = () => {
    navigate('/guardians/new');
  };

  const handleDelete = (id: string) => {
    setGuardianToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (guardianToDelete) {
      deleteMutation.mutate(guardianToDelete);
    }
  };

  if (loading || !user) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">{t('guardians.title')}</h1>
          <Button onClick={handleAdd}>
            <Plus className="mr-2 h-4 w-4" />
            {t('guardians.addGuardian')}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('guardians.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground">{t('common.loading')}</p>
            ) : guardians && guardians.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('guardians.firstName')}</TableHead>
                    <TableHead>{t('guardians.lastName')}</TableHead>
                    <TableHead>{t('guardians.relationship')}</TableHead>
                    <TableHead>{t('guardians.site')}</TableHead>
                    <TableHead>{t('guardians.phone')}</TableHead>
                    <TableHead>{t('guardians.email')}</TableHead>
                    <TableHead>{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {guardians.map((guardian) => (
                    <TableRow key={guardian.id}>
                      <TableCell className="font-medium">{guardian.first_name}</TableCell>
                      <TableCell>{guardian.last_name}</TableCell>
                      <TableCell>{guardian.relationship || '-'}</TableCell>
                      <TableCell>{guardian.sites?.name}</TableCell>
                      <TableCell>{guardian.phone || '-'}</TableCell>
                      <TableCell>{guardian.email || '-'}</TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(guardian.id)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(guardian.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground">No guardians found</p>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the guardian and all associated records.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default Guardians;
