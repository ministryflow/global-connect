import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Plus, Trash2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { useState, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface LeadersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: 'country' | 'site';
  id: string;
  name: string;
}

export const LeadersDialog = ({ open, onOpenChange, type, id, name }: LeadersDialogProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const roleType = type === 'country' ? 'country_leader' : 'site_leader';
  const tableName = type === 'country' ? 'user_countries' : 'user_sites';

  // Fetch current leaders
  const { data: leaders, isLoading } = useQuery({
    queryKey: [tableName, id],
    queryFn: async () => {
      if (type === 'country') {
        const { data, error } = await supabase
          .from('user_countries')
          .select(`
            id,
            user_id
          `)
          .eq('country_id', id);

        if (error) throw error;

        // Fetch profile info for each user
        if (data && data.length > 0) {
          const userIds = data.map(d => d.user_id);
          const { data: profiles, error: profilesError } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .in('id', userIds);

          if (profilesError) throw profilesError;

          return data.map(d => ({
            ...d,
            profiles: profiles?.find(p => p.id === d.user_id)
          }));
        }

        return data;
      } else {
        const { data, error } = await supabase
          .from('user_sites')
          .select(`
            id,
            user_id
          `)
          .eq('site_id', id);

        if (error) throw error;

        // Fetch profile info for each user
        if (data && data.length > 0) {
          const userIds = data.map(d => d.user_id);
          const { data: profiles, error: profilesError } = await supabase
            .from('profiles')
            .select('id, full_name, email')
            .in('id', userIds);

          if (profilesError) throw profilesError;

          return data.map(d => ({
            ...d,
            profiles: profiles?.find(p => p.id === d.user_id)
          }));
        }

        return data;
      }
    },
    enabled: open,
  });

  // Fetch all adults (non-children) from people
  const { data: allPeople, isLoading: isLoadingPeople } = useQuery({
    queryKey: ['people-adults'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('people')
        .select('id, first_name, last_name, email, user_id')
        .eq('is_child', false)
        .order('first_name');

      if (error) throw error;
      return data || [];
    },
    enabled: open,
  });

  // Filter out people who are already assigned as leaders
  const availablePeople = useMemo(() => {
    if (!allPeople) return [];
    const assignedUserIds = new Set(
      leaders?.map(l => l.user_id).filter(Boolean) || []
    );
    return allPeople.filter(person => !person.user_id || !assignedUserIds.has(person.user_id));
  }, [allPeople, leaders]);

  // Filter people based on search query
  const filteredPeople = useMemo(() => {
    if (!availablePeople) return [];
    if (!searchQuery) return availablePeople;

    const query = searchQuery.toLowerCase();
    return availablePeople.filter(person => 
      person.first_name.toLowerCase().includes(query) ||
      person.last_name.toLowerCase().includes(query) ||
      person.email?.toLowerCase().includes(query)
    );
  }, [availablePeople, searchQuery]);

  const addLeaderMutation = useMutation({
    mutationFn: async (personId: string) => {
      // First, check if the person has a user_id
      const { data: person, error: personError } = await supabase
        .from('people')
        .select('user_id')
        .eq('id', personId)
        .single();

      if (personError) throw personError;
      if (!person.user_id) {
        throw new Error('This person does not have app access. Please grant them access first.');
      }

      const insertData: any = {
        user_id: person.user_id,
      };

      if (type === 'country') {
        insertData.country_id = id;
      } else {
        insertData.site_id = id;
      }

      const { error } = await supabase
        .from(tableName)
        .insert(insertData);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [tableName, id] });
      queryClient.invalidateQueries({ queryKey: ['people-adults'] });
      queryClient.invalidateQueries({ queryKey: ['countries-with-sites'] });
      queryClient.invalidateQueries({ queryKey: ['country-leaders-counts'] });
      queryClient.invalidateQueries({ queryKey: ['site-leaders-counts'] });
      toast.success(t('settings.addLeaderSuccess'));
      setSelectedUserId('');
      setSearchQuery('');
    },
    onError: (error: any) => {
      toast.error(t('settings.addLeaderError') + ': ' + error.message);
    },
  });

  const removeLeaderMutation = useMutation({
    mutationFn: async (recordId: string) => {
      const { error } = await supabase
        .from(tableName)
        .delete()
        .eq('id', recordId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [tableName, id] });
      queryClient.invalidateQueries({ queryKey: ['people-adults'] });
      queryClient.invalidateQueries({ queryKey: ['countries-with-sites'] });
      queryClient.invalidateQueries({ queryKey: ['country-leaders-counts'] });
      queryClient.invalidateQueries({ queryKey: ['site-leaders-counts'] });
      toast.success(t('settings.removeLeaderSuccess'));
    },
    onError: (error: any) => {
      toast.error(t('settings.removeLeaderError') + ': ' + error.message);
    },
  });

  const handleAddLeader = (personId: string) => {
    setSelectedUserId(personId);
    addLeaderMutation.mutate(personId);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {type === 'country' 
              ? t('settings.countryLeaders') 
              : t('settings.siteLeaders')}
            {' - '}
            {name}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search and add new leader */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t('settings.searchPeople')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            
            {searchQuery && (
              <ScrollArea className="h-48 rounded-md border">
                <div className="p-2 space-y-1">
                  {isLoadingPeople ? (
                    <p className="text-sm text-muted-foreground p-2">
                      {t('common.loading')}
                    </p>
                  ) : filteredPeople.length > 0 ? (
                    filteredPeople.map((person) => (
                      <button
                        key={person.id}
                        onClick={() => handleAddLeader(person.id)}
                        disabled={addLeaderMutation.isPending}
                        className="w-full text-left p-2 rounded-md hover:bg-accent transition-colors disabled:opacity-50"
                      >
                        <p className="font-medium">
                          {person.first_name} {person.last_name}
                        </p>
                        {person.email && (
                          <p className="text-sm text-muted-foreground">
                            {person.email}
                          </p>
                        )}
                        {!person.user_id && (
                          <Badge variant="outline" className="mt-1 text-xs">
                            {t('settings.noAppAccess')}
                          </Badge>
                        )}
                      </button>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground p-2">
                      {t('settings.noResults')}
                    </p>
                  )}
                </div>
              </ScrollArea>
            )}
          </div>

          {/* Current leaders list */}
          <div className="space-y-2">
            <h4 className="font-medium text-sm text-muted-foreground">
              {t('settings.currentLeaders')}
            </h4>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">{t('common.loading')}</p>
            ) : leaders && leaders.length > 0 ? (
              <div className="space-y-2">
                {leaders.map((leader: any) => (
                  <div
                    key={leader.id}
                    className="flex items-center justify-between rounded-md border p-3"
                  >
                    <div>
                      <p className="font-medium">{leader.profiles.full_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {leader.profiles.email}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeLeaderMutation.mutate(leader.id)}
                      disabled={removeLeaderMutation.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t('settings.noLeaders')}
              </p>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};