import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Plus, Trash2, Pencil, User } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { usePermissions } from '@/hooks/usePermissions';

const People = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { data: permissions } = usePermissions();
  const queryClient = useQueryClient();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [personToDelete, setPersonToDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: people, isLoading } = useQuery({
    queryKey: ['people', permissions?.allowedGroups],
    queryFn: async () => {
      if (!permissions) return [];

      // For group members, only show people in their groups
      if (permissions.isGroupMember && !permissions.isSiteLeader && !permissions.isCountryLeader && !permissions.isMasterAdmin) {
        if (permissions.allowedGroups.length === 0) return [];

        const { data, error } = await supabase
          .from('people')
          .select(`
            *,
            households (name),
            person_groups!inner (
              group_id,
              role,
              is_active,
              groups (name)
            )
          `)
          .in('person_groups.group_id', permissions.allowedGroups)
          .eq('person_groups.is_active', true)
          .order('first_name');

        if (error) throw error;
        return data;
      }

      // For leaders, show all people in their permitted groups or all if master admin
      if (permissions.isMasterAdmin) {
        // Master admin sees everyone
        const { data, error } = await supabase
          .from('people')
          .select(`
            *,
            households (name),
            person_groups (
              group_id,
              role,
              is_active,
              groups (name)
            )
          `)
          .order('first_name');
        
        if (error) throw error;
        return data;
      } else {
        // Site/Country leaders see people in their allowed groups
        if (permissions.allowedGroups.length === 0) return [];

        const { data, error } = await supabase
          .from('people')
          .select(`
            *,
            households (name),
            person_groups!inner (
              group_id,
              role,
              is_active,
              groups (name)
            )
          `)
          .in('person_groups.group_id', permissions.allowedGroups)
          .order('first_name');
        
        if (error) throw error;
        return data;
      }
    },
    enabled: !!user && !!permissions,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('people')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['people'] });
      toast.success(t('people.deleteSuccess'));
      setDeleteDialogOpen(false);
      setPersonToDelete(null);
    },
    onError: (error) => {
      toast.error(t('people.deleteError') + ': ' + error.message);
    },
  });

  const handleEdit = (id: string) => {
    navigate(`/people/${id}/edit`);
  };

  const handleView = (id: string) => {
    navigate(`/people/${id}`);
  };

  const handleAdd = () => {
    navigate('/people/new');
  };

  const handleDelete = (id: string) => {
    setPersonToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (personToDelete) {
      deleteMutation.mutate(personToDelete);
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
          <h1 className="text-3xl font-bold text-foreground">{t('people.title')}</h1>
          <Button onClick={handleAdd}>
            <Plus className="mr-2 h-4 w-4" />
            {t('people.addPerson')}
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('people.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground">{t('common.loading')}</p>
            ) : people && people.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12"></TableHead>
                    <TableHead>{t('people.name')}</TableHead>
                    <TableHead>{t('people.type')}</TableHead>
                    <TableHead>{t('people.gender')}</TableHead>
                    <TableHead>{t('people.phone')}</TableHead>
                    <TableHead>{t('people.email')}</TableHead>
                    <TableHead>{t('people.groups')}</TableHead>
                    <TableHead>{t('people.status')}</TableHead>
                    <TableHead>{t('common.actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {people.map((person) => (
                    <TableRow key={person.id}>
                      <TableCell>
                        <Avatar className="h-10 w-10">
                          {person.photo_url ? (
                            <AvatarImage src={person.photo_url} alt={`${person.first_name} ${person.last_name}`} />
                          ) : (
                            <AvatarFallback>
                              {person.first_name?.[0]}{person.last_name?.[0]}
                            </AvatarFallback>
                          )}
                        </Avatar>
                      </TableCell>
                      <TableCell 
                        className="font-medium cursor-pointer hover:text-primary hover:underline transition-colors"
                        onClick={() => handleEdit(person.id)}
                      >
                        {person.first_name} {person.last_name}
                      </TableCell>
                      <TableCell>
                        <Badge variant={person.is_child ? 'default' : 'secondary'}>
                          {person.is_child ? t('people.child') : t('people.adult')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {person.gender ? t(`people.${person.gender}`) : '-'}
                      </TableCell>
                      <TableCell>{person.phone || '-'}</TableCell>
                      <TableCell>{person.email || '-'}</TableCell>
                      <TableCell>
                        {person.person_groups && person.person_groups.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {person.person_groups.map((pg: any) => (
                              <Badge key={pg.group_id} variant="outline" className="text-xs">
                                {pg.groups.name}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(person.status)}>
                          {person.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => handleView(person.id)}>
                            <User className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleEdit(person.id)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(person.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground">{t('people.noPeople')}</p>
            )}
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('people.deleteConfirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('people.deleteConfirmDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>{t('common.delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
};

export default People;
