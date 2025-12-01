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
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';

const Kids = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [kidToDelete, setKidToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: kids, isLoading } = useQuery({
    queryKey: ['kids'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('kids')
        .select(`
          *,
          sites (name),
          groups (name),
          kid_guardians (guardian_id)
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
        .from('kids')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['kids'] });
      toast.success('Student deleted successfully');
      setDeleteDialogOpen(false);
      setKidToDelete(null);
    },
    onError: (error) => {
      toast.error('Failed to delete student: ' + error.message);
    },
  });

  const handleEdit = (id: string) => {
    navigate(`/kids/${id}/edit`);
  };

  const handleAdd = () => {
    navigate('/kids/new');
  };

  const handleDelete = (id: string) => {
    setKidToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (kidToDelete) {
      deleteMutation.mutate(kidToDelete);
    }
  };

  if (loading || !user) {
    return null;
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-500';
      case 'inactive':
        return 'bg-yellow-500';
      case 'former':
        return 'bg-gray-500';
      default:
        return 'bg-gray-500';
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">{t('kids.title')}</h1>
          <Button onClick={handleAdd}>
            <Plus className="mr-2 h-4 w-4" />
            {t('kids.addKid')}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('kids.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground">{t('common.loading')}</p>
            ) : kids && kids.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('kids.firstName')}</TableHead>
                    <TableHead>{t('kids.lastName')}</TableHead>
                    <TableHead>{t('kids.site')}</TableHead>
                    <TableHead>{t('kids.group')}</TableHead>
                    <TableHead>{t('kids.status')}</TableHead>
                    <TableHead>{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {kids.map((kid) => (
                    <TableRow key={kid.id}>
                      <TableCell className="font-medium">{kid.first_name}</TableCell>
                      <TableCell>{kid.last_name}</TableCell>
                      <TableCell>{kid.sites?.name}</TableCell>
                      <TableCell>{kid.groups?.name || '-'}</TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(kid.status)}>
                          {kid.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(kid.id)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(kid.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground">No students found</p>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the student and all associated records.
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

export default Kids;
