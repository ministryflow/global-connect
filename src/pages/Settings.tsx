import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { CountriesManager } from '@/components/settings/CountriesManager';

const Settings = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  // Check if current user is master_admin
  const { data: currentUserRole } = useQuery({
    queryKey: ['current-user-role', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const isMasterAdmin = currentUserRole?.role === 'master_admin';

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
    if (!loading && user && !isMasterAdmin) {
      navigate('/');
    }
  }, [user, loading, isMasterAdmin, navigate]);

  if (loading || !user || !isMasterAdmin) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-foreground">{t('settings.title')}</h1>
        </div>

        <Tabs defaultValue="countries" className="w-full">
          <TabsList>
            <TabsTrigger value="countries">{t('settings.countriesAndSites')}</TabsTrigger>
          </TabsList>
          
          <TabsContent value="countries" className="mt-6">
            <CountriesManager />
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
};

export default Settings;
