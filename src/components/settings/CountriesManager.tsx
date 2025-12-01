import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Pencil, Trash2, ChevronDown, ChevronRight, Users } from 'lucide-react';
import { toast } from 'sonner';
import { CountryDialog } from './CountryDialog';
import { SiteDialog } from './SiteDialog';
import { LeadersDialog } from './LeadersDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';

export const CountriesManager = () => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [expandedCountries, setExpandedCountries] = useState<Set<string>>(new Set());
  const [countryDialogOpen, setCountryDialogOpen] = useState(false);
  const [siteDialogOpen, setSiteDialogOpen] = useState(false);
  const [leadersDialogOpen, setLeadersDialogOpen] = useState(false);
  const [editingCountry, setEditingCountry] = useState<any>(null);
  const [editingSite, setEditingSite] = useState<any>(null);
  const [selectedCountryId, setSelectedCountryId] = useState<string>('');
  const [selectedLeadersContext, setSelectedLeadersContext] = useState<{ type: 'country' | 'site'; id: string; name: string } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ type: 'country' | 'site'; id: string; name: string } | null>(null);

  const { data: countries, isLoading } = useQuery({
    queryKey: ['countries-with-sites'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('countries')
        .select(`
          *,
          sites (
            id,
            name,
            address,
            contact_email,
            contact_phone
          )
        `)
        .order('name');
      if (error) throw error;
      return data;
    },
  });

  // Fetch country leaders counts
  const { data: countryLeadersCounts } = useQuery({
    queryKey: ['country-leaders-counts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_countries')
        .select('country_id');
      if (error) throw error;
      
      const counts: Record<string, number> = {};
      data.forEach((item) => {
        counts[item.country_id] = (counts[item.country_id] || 0) + 1;
      });
      return counts;
    },
  });

  // Fetch site leaders counts
  const { data: siteLeadersCounts } = useQuery({
    queryKey: ['site-leaders-counts'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_sites')
        .select('site_id');
      if (error) throw error;
      
      const counts: Record<string, number> = {};
      data.forEach((item) => {
        counts[item.site_id] = (counts[item.site_id] || 0) + 1;
      });
      return counts;
    },
  });

  const deleteCountryMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('countries')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['countries-with-sites'] });
      toast.success(t('settings.deleteCountrySuccess'));
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    },
    onError: (error: any) => {
      toast.error(t('settings.deleteCountryError') + ': ' + error.message);
    },
  });

  const deleteSiteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('sites')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['countries-with-sites'] });
      queryClient.invalidateQueries({ queryKey: ['sites'] });
      toast.success(t('settings.deleteSiteSuccess'));
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    },
    onError: (error: any) => {
      toast.error(t('settings.deleteSiteError') + ': ' + error.message);
    },
  });

  const toggleCountry = (countryId: string) => {
    const newExpanded = new Set(expandedCountries);
    if (newExpanded.has(countryId)) {
      newExpanded.delete(countryId);
    } else {
      newExpanded.add(countryId);
    }
    setExpandedCountries(newExpanded);
  };

  const handleAddCountry = () => {
    setEditingCountry(null);
    setCountryDialogOpen(true);
  };

  const handleEditCountry = (country: any) => {
    setEditingCountry(country);
    setCountryDialogOpen(true);
  };

  const handleAddSite = (countryId: string) => {
    setSelectedCountryId(countryId);
    setEditingSite(null);
    setSiteDialogOpen(true);
  };

  const handleEditSite = (site: any) => {
    setEditingSite(site);
    setSiteDialogOpen(true);
  };

  const handleDeleteCountry = (country: any) => {
    setItemToDelete({ type: 'country', id: country.id, name: country.name });
    setDeleteDialogOpen(true);
  };

  const handleDeleteSite = (site: any) => {
    setItemToDelete({ type: 'site', id: site.id, name: site.name });
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (!itemToDelete) return;
    
    if (itemToDelete.type === 'country') {
      deleteCountryMutation.mutate(itemToDelete.id);
    } else {
      deleteSiteMutation.mutate(itemToDelete.id);
    }
  };

  const handleManageCountryLeaders = (country: any) => {
    setSelectedLeadersContext({ type: 'country', id: country.id, name: country.name });
    setLeadersDialogOpen(true);
  };

  const handleManageSiteLeaders = (site: any) => {
    setSelectedLeadersContext({ type: 'site', id: site.id, name: site.name });
    setLeadersDialogOpen(true);
  };

  if (isLoading) {
    return <p className="text-muted-foreground">{t('common.loading')}</p>;
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t('settings.countriesAndSites')}</CardTitle>
          <Button onClick={handleAddCountry}>
            <Plus className="mr-2 h-4 w-4" />
            {t('settings.addCountry')}
          </Button>
        </CardHeader>
        <CardContent>
          {countries && countries.length > 0 ? (
            <div className="space-y-4">
              {countries.map((country) => (
                <div key={country.id} className="rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleCountry(country.id)}
                      >
                        {expandedCountries.has(country.id) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </Button>
                      <div>
                        <h3 className="font-semibold text-lg">{country.name}</h3>
                        <div className="flex gap-2 mt-1 items-center">
                          {country.code && (
                            <Badge variant="outline">
                              {country.code}
                            </Badge>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handleManageCountryLeaders(country)}
                          >
                            <Users className="h-3 w-3 mr-1" />
                            {countryLeadersCounts?.[country.id] || 0} {t('settings.countryLeadersShort')}
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleAddSite(country.id)}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        {t('settings.addSite')}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditCountry(country)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteCountry(country)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {expandedCountries.has(country.id) && (
                    <div className="mt-4 ml-8 space-y-2">
                      {country.sites && country.sites.length > 0 ? (
                        country.sites.map((site: any) => (
                          <div
                            key={site.id}
                            className="flex items-center justify-between rounded-md border bg-muted/30 p-3"
                          >
                            <div className="flex-1">
                              <p className="font-medium">{site.name}</p>
                              {site.address && (
                                <p className="text-sm text-muted-foreground">{site.address}</p>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-7 text-xs mt-1"
                                onClick={() => handleManageSiteLeaders(site)}
                              >
                                <Users className="h-3 w-3 mr-1" />
                                {siteLeadersCounts?.[site.id] || 0} {t('settings.siteLeadersShort')}
                              </Button>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEditSite(site)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteSite(site)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {t('settings.noSites')}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">{t('settings.noCountries')}</p>
          )}
        </CardContent>
      </Card>

      <CountryDialog
        open={countryDialogOpen}
        onOpenChange={setCountryDialogOpen}
        country={editingCountry}
      />

      <SiteDialog
        open={siteDialogOpen}
        onOpenChange={setSiteDialogOpen}
        site={editingSite}
        countryId={selectedCountryId}
      />

      {selectedLeadersContext && (
        <LeadersDialog
          open={leadersDialogOpen}
          onOpenChange={setLeadersDialogOpen}
          type={selectedLeadersContext.type}
          id={selectedLeadersContext.id}
          name={selectedLeadersContext.name}
        />
      )}

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {itemToDelete?.type === 'country'
                ? t('settings.deleteCountryTitle')
                : t('settings.deleteSiteTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {itemToDelete?.type === 'country'
                ? t('settings.deleteCountryDescription')
                : t('settings.deleteSiteDescription')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>
              {t('common.delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
