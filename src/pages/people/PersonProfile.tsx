import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ArrowLeft, Pencil, Mail, Phone, MapPin, Calendar, Users, Shield } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const PersonProfile = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: person, isLoading } = useQuery({
    queryKey: ['person', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('people')
        .select(`
          *,
          households (name),
          person_groups (
            role,
            groups (id, name)
          ),
          profiles!people_user_id_fkey (
            id,
            email,
            user_roles (role),
            user_sites (site_id, phone, sites(name))
          )
        `)
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id && !!user,
  });

  const { data: householdMembers } = useQuery({
    queryKey: ['household-members', person?.household_id],
    queryFn: async () => {
      if (!person?.household_id) return [];
      const { data, error } = await supabase
        .from('people')
        .select('*')
        .eq('household_id', person.household_id)
        .neq('id', id);
      if (error) throw error;
      return data;
    },
    enabled: !!person?.household_id,
  });

  if (loading || !user || isLoading) {
    return (
      <Layout>
        <p className="text-muted-foreground">{t('common.loading')}</p>
      </Layout>
    );
  }

  if (!person) {
    return (
      <Layout>
        <p className="text-muted-foreground">{t('people.notFound')}</p>
      </Layout>
    );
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
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate('/people')}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-foreground">
                {person.first_name} {person.last_name}
              </h1>
              <div className="flex gap-2 mt-2">
                <Badge variant={person.is_child ? 'default' : 'secondary'}>
                  {person.is_child ? t('people.child') : t('people.adult')}
                </Badge>
                <Badge className={getStatusColor(person.status)}>
                  {person.status}
                </Badge>
              </div>
            </div>
          </div>
          <Button onClick={() => navigate(`/people/${id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            {t('common.edit')}
          </Button>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {/* Personal Information */}
          <Card>
            <CardHeader>
              <CardTitle>{t('people.personalInfo')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {person.birthday && (
                <div className="flex items-center gap-3">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('people.birthday')}</p>
                    <p className="font-medium">{new Date(person.birthday).toLocaleDateString()}</p>
                  </div>
                </div>
              )}

              {person.phone && (
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('people.phone')}</p>
                    <p className="font-medium">{person.phone}</p>
                  </div>
                </div>
              )}

              {person.email && (
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('people.email')}</p>
                    <p className="font-medium">{person.email}</p>
                  </div>
                </div>
              )}

              {person.address && (
                <div className="flex items-center gap-3">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">{t('people.address')}</p>
                    <p className="font-medium">{person.address}</p>
                  </div>
                </div>
              )}

              {person.notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">{t('people.notes')}</p>
                    <p className="text-sm">{person.notes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Groups */}
          <Card>
            <CardHeader>
              <CardTitle>{t('people.groups')}</CardTitle>
            </CardHeader>
            <CardContent>
              {person.person_groups && person.person_groups.length > 0 ? (
                <div className="space-y-3">
                  {person.person_groups.map((pg: any) => (
                    <div key={pg.groups.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium">{pg.groups.name}</span>
                      </div>
                      <Badge variant={pg.role === 'leader' ? 'default' : 'secondary'}>
                        {pg.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t('people.noGroups')}</p>
              )}
            </CardContent>
          </Card>

          {/* Household */}
          {person.households && (
            <Card>
              <CardHeader>
                <CardTitle>{t('people.household')}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                    <Shield className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{person.households.name}</span>
                  </div>

                  {householdMembers && householdMembers.length > 0 && (
                    <>
                      <Separator />
                      <div>
                        <p className="text-sm text-muted-foreground mb-3">{t('people.householdMembers')}</p>
                        <div className="space-y-2">
                          {householdMembers.map((member) => (
                            <div
                              key={member.id}
                              className="flex items-center justify-between p-2 border rounded cursor-pointer hover:bg-accent"
                              onClick={() => navigate(`/people/${member.id}`)}
                            >
                              <span className="text-sm">
                                {member.first_name} {member.last_name}
                              </span>
                              <Badge variant={member.is_child ? 'default' : 'secondary'} className="text-xs">
                                {member.is_child ? t('people.child') : t('people.adult')}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Consents (Children only) */}
          {person.is_child && (
            <Card>
              <CardHeader>
                <CardTitle>{t('people.consents')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm">{t('people.photoConsent')}</span>
                  <Badge variant={person.photo_consent ? 'default' : 'secondary'}>
                    {person.photo_consent ? t('common.yes') : t('common.no')}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">{t('people.agreementConsent')}</span>
                  <Badge variant={person.agreement_consent ? 'default' : 'secondary'}>
                    {person.agreement_consent ? t('common.yes') : t('common.no')}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">{t('people.observationConsent')}</span>
                  <Badge variant={person.observation_consent ? 'default' : 'secondary'}>
                    {person.observation_consent ? t('common.yes') : t('common.no')}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {/* App Access & Permissions (Adults only) */}
          {!person.is_child && (
            <Card>
              <CardHeader>
                <CardTitle>{t('people.permissions')}</CardTitle>
              </CardHeader>
              <CardContent>
                {person.profiles ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                      <Shield className="h-4 w-4 text-primary" />
                      <div>
                        <p className="font-medium">{person.profiles.email}</p>
                        <p className="text-sm text-muted-foreground">{t('people.appAccess')}</p>
                      </div>
                    </div>

                    {person.profiles.user_roles && person.profiles.user_roles.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">{t('people.appRole')}</p>
                        <Badge className="text-sm">
                          {t(`roles.${person.profiles.user_roles[0].role}`)}
                        </Badge>
                      </div>
                    )}

                    {person.profiles.user_sites && person.profiles.user_sites.length > 0 && (
                      <>
                        <Separator />
                        <div className="space-y-3">
                          <p className="text-sm font-medium">{t('people.appSite')}</p>
                          {person.profiles.user_sites.map((us: any) => (
                            <div key={us.site_id} className="flex items-center justify-between">
                              <span className="text-sm">{us.sites?.name}</span>
                              {us.phone && (
                                <span className="text-sm text-muted-foreground">{us.phone}</span>
                              )}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{t('people.noAppAccess')}</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default PersonProfile;
