import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Tables } from '@/integrations/supabase/types';
import { usePermissions } from '@/hooks/usePermissions';

const Groups = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { data: permissions } = usePermissions();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: groups, isLoading } = useQuery({
    queryKey: ['groups', permissions?.allowedGroups],
    queryFn: async () => {
      if (!permissions) return [];

      let query = supabase
        .from('groups')
        .select(`
          *,
          sites (name, country_id),
          profiles!groups_assigned_user_id_fkey (full_name)
        `)
        .order('name');

      // Filter based on permissions
      if (!permissions.isMasterAdmin) {
        if (permissions.allowedGroups.length > 0) {
          query = query.in('id', permissions.allowedGroups);
        } else {
          // If no groups allowed, return empty
          return [];
        }
      }
      
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user && !!permissions,
  });


  const createGroupMutation = useMutation({
    mutationFn: async () => {
      // Get the first available site for default creation
      const { data: sites, error: sitesError } = await supabase
        .from('sites')
        .select('id')
        .limit(1);
      
      if (sitesError) throw sitesError;
      if (!sites || sites.length === 0) {
        throw new Error('No sites available. Please create a site first.');
      }

      // Create group with default values
      const { data: result, error } = await supabase
        .from('groups')
        .insert([{
          name: 'New Group',
          site_id: sites[0].id,
          grade_level: 'All Ages',
          meeting_days: 'To be determined',
          meeting_time: '15:00',
          timezone: 'America/New_York',
          is_open: true
        }])
        .select('id')
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      toast.success('New group created! Please update the details.');
      // Navigate directly to the settings tab
      navigate(`/groups/${result.id}?tab=settings`);
    },
    onError: (error) => {
      toast.error('Failed to create group: ' + error.message);
    },
  });


  const handleAdd = () => {
    createGroupMutation.mutate();
  };

  if (loading || !user) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">{t('groups.title')}</h1>
          {/* Only site leaders and above can create groups */}
          {permissions && (permissions.isSiteLeader || permissions.isCountryLeader || permissions.isMasterAdmin) && (
            <Button onClick={handleAdd}>
              <Plus className="mr-2 h-4 w-4" />
              {t('groups.addGroup')}
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t('groups.title')}</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground">{t('common.loading')}</p>
            ) : groups && groups.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16"></TableHead>
                    <TableHead>{t('groups.name')}</TableHead>
                    <TableHead>{t('groups.site')}</TableHead>
                    <TableHead>{t('groups.gradeLevel')}</TableHead>
                    <TableHead>{t('groups.meetingDays')}</TableHead>
                    <TableHead>{t('groups.mentor')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {groups.map((group) => (
                    <TableRow key={group.id} className="cursor-pointer" onClick={() => navigate(`/groups/${group.id}`)}>
                      <TableCell>
                        <div className="w-12 h-8 rounded overflow-hidden border bg-muted flex items-center justify-center">
                          {group.image_url ? (
                            <img src={group.image_url} alt={group.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="text-xs font-semibold text-muted-foreground/50">
                              {group.name?.[0]}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium hover:text-primary">{group.name}</TableCell>
                      <TableCell>{group.sites?.name}</TableCell>
                      <TableCell>{group.grade_level}</TableCell>
                      <TableCell>{group.meeting_days}</TableCell>
                      <TableCell>{group.profiles?.full_name || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="text-muted-foreground">No groups found</p>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default Groups;
