import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, CheckCircle, XCircle, Mail, Phone, MapPin, Users, FileText, Image as ImageIcon, Download } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';

export default function ApplicationDetail() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const { user, loading } = useAuth();
  const [notes, setNotes] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  const { data: application, isLoading } = useQuery({
    queryKey: ['application', id],
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase
        .from('applications')
        .select(`
          *,
          sites (
            name,
            country,
            address
          ),
          application_children (
            *
          )
        `)
        .eq('id', id)
        .single();

      if (error) throw error;
      setNotes(data.notes || '');
      return data;
    },
    enabled: !!id && !!user,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      const { error } = await supabase
        .from('applications')
        .update({
          status,
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id,
          notes,
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['application', id] });
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success(t('applications.statusUpdated'));
    },
    onError: (error) => {
      console.error('Error updating status:', error);
      toast.error(t('applications.updateError'));
    },
  });

  const saveNotesMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('applications')
        .update({ notes })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['application', id] });
      toast.success(t('applications.notesSaved'));
    },
    onError: (error) => {
      console.error('Error saving notes:', error);
      toast.error(t('applications.notesError'));
    },
  });

  if (loading || isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </Layout>
    );
  }

  if (!application) {
    return (
      <Layout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">{t('applications.notFound')}</p>
        </div>
      </Layout>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />{t('applications.approved')}</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />{t('applications.rejected')}</Badge>;
      default:
        return <Badge variant="secondary">{t('applications.pending')}</Badge>;
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate('/applications')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold">
              {application.parent_first_name} {application.parent_last_name}
            </h1>
            <p className="text-muted-foreground">
              {t('applications.submittedOn')} {format(new Date(application.created_at), 'MMMM d, yyyy')}
            </p>
          </div>
          {getStatusBadge(application.status)}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Parent Information */}
            <Card>
              <CardHeader>
                <CardTitle>{t('applications.parentInfo')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">{t('applications.name')}</p>
                      <p className="font-medium">{application.parent_first_name} {application.parent_last_name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">{t('applications.email')}</p>
                      <p className="font-medium">{application.parent_email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">{t('applications.phone')}</p>
                      <p className="font-medium">{application.parent_phone}</p>
                    </div>
                  </div>
                  {application.parent_address && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="text-sm text-muted-foreground">{t('applications.address')}</p>
                        <p className="font-medium">{application.parent_address}</p>
                      </div>
                    </div>
                  )}
                </div>

                {application.spouse_first_name && (
                  <>
                    <Separator />
                    <div>
                      <h4 className="font-semibold mb-3">{t('applications.spouseInfo')}</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">{t('applications.name')}</p>
                          <p className="font-medium">{application.spouse_first_name} {application.spouse_last_name}</p>
                        </div>
                        {application.spouse_email && (
                          <div>
                            <p className="text-sm text-muted-foreground">{t('applications.email')}</p>
                            <p className="font-medium">{application.spouse_email}</p>
                          </div>
                        )}
                        {application.spouse_phone && (
                          <div>
                            <p className="text-sm text-muted-foreground">{t('applications.phone')}</p>
                            <p className="font-medium">{application.spouse_phone}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Site Information */}
            <Card>
              <CardHeader>
                <CardTitle>{t('applications.selectedSite')}</CardTitle>
              </CardHeader>
              <CardContent>
                {application.sites ? (
                  <div>
                    <p className="font-medium text-lg">{application.sites.name}</p>
                    <p className="text-muted-foreground">{application.sites.country}</p>
                    {application.sites.address && (
                      <p className="text-sm text-muted-foreground mt-2">{application.sites.address}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-muted-foreground">{t('applications.noSite')}</p>
                )}
              </CardContent>
            </Card>

            {/* Children Information */}
            <Card>
              <CardHeader>
                <CardTitle>{t('applications.children')} ({application.application_children?.length || 0})</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {application.application_children?.map((child: any, index: number) => (
                  <div key={child.id} className="space-y-4">
                    {index > 0 && <Separator />}
                    <div className="flex items-start gap-4">
                      <Avatar className="h-16 w-16">
                        {child.photo_url ? (
                          <AvatarImage src={child.photo_url} alt={`${child.first_name} ${child.last_name}`} />
                        ) : (
                          <AvatarFallback className="text-lg">
                            {child.first_name[0]}{child.last_name[0]}
                          </AvatarFallback>
                        )}
                      </Avatar>
                      <div className="flex-1 space-y-3">
                        <div>
                          <h4 className="font-semibold text-lg">{child.first_name} {child.last_name}</h4>
                          <div className="flex gap-2 mt-1">
                            <Badge variant="outline">{child.grade}</Badge>
                            <Badge variant="outline">{format(new Date(child.birthday), 'MMM d, yyyy')}</Badge>
                          </div>
                        </div>

                        {child.is_part_of_church && child.church_name && (
                          <div>
                            <p className="text-sm text-muted-foreground">{t('applications.church')}</p>
                            <p className="font-medium">{child.church_name}</p>
                          </div>
                        )}

                        <div>
                          <p className="text-sm font-semibold mb-2">{t('applications.emergencyContact')}</p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                            <div>
                              <p className="text-muted-foreground">{t('applications.name')}</p>
                              <p>{child.guardian_name}</p>
                            </div>
                            <div>
                              <p className="text-muted-foreground">{t('applications.phone')}</p>
                              <p>{child.guardian_phone}</p>
                            </div>
                            {child.guardian_email && (
                              <div>
                                <p className="text-muted-foreground">{t('applications.email')}</p>
                                <p>{child.guardian_email}</p>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Consents */}
                        <div>
                          <p className="text-sm font-semibold mb-2">{t('applications.consents')}</p>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              {child.observation_consent_signed ? (
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-500" />
                              )}
                              <span className="text-sm">{t('applications.observationConsent')}</span>
                              {child.observation_consent_url && (
                                <a href={child.observation_consent_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-xs">
                                  <Download className="h-3 w-3 inline mr-1" />
                                  {t('applications.viewDocument')}
                                </a>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {child.agreement_consent_signed ? (
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-500" />
                              )}
                              <span className="text-sm">{t('applications.agreementConsent')}</span>
                              {child.agreement_consent_url && (
                                <a href={child.agreement_consent_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-xs">
                                  <Download className="h-3 w-3 inline mr-1" />
                                  {t('applications.viewDocument')}
                                </a>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {child.photo_consent_signed ? (
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-500" />
                              )}
                              <span className="text-sm">{t('applications.photoConsent')}</span>
                              {child.photo_consent_url && (
                                <a href={child.photo_consent_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-xs">
                                  <Download className="h-3 w-3 inline mr-1" />
                                  {t('applications.viewDocument')}
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Actions */}
            {application.status === 'pending' && (
              <Card>
                <CardHeader>
                  <CardTitle>{t('applications.actions')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button
                    className="w-full bg-green-600 hover:bg-green-700"
                    onClick={() => updateStatusMutation.mutate('approved')}
                  >
                    <CheckCircle className="h-4 w-4 mr-2" />
                    {t('applications.approve')}
                  </Button>
                  <Button
                    variant="destructive"
                    className="w-full"
                    onClick={() => updateStatusMutation.mutate('rejected')}
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    {t('applications.reject')}
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Notes */}
            <Card>
              <CardHeader>
                <CardTitle>{t('applications.notes')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="notes">{t('applications.reviewNotes')}</Label>
                  <Textarea
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={6}
                    placeholder={t('applications.notesPlaceholder')}
                  />
                </div>
                <Button onClick={() => saveNotesMutation.mutate()} className="w-full">
                  <FileText className="h-4 w-4 mr-2" />
                  {t('applications.saveNotes')}
                </Button>
              </CardContent>
            </Card>

            {/* Application Details */}
            <Card>
              <CardHeader>
                <CardTitle>{t('applications.details')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <p className="text-muted-foreground">{t('applications.submittedDate')}</p>
                  <p className="font-medium">{format(new Date(application.created_at), 'PPP')}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('applications.language')}</p>
                  <p className="font-medium">{application.language === 'en' ? 'English' : 'Español'}</p>
                </div>
                {application.reviewed_at && (
                  <div>
                    <p className="text-muted-foreground">{t('applications.reviewedDate')}</p>
                    <p className="font-medium">{format(new Date(application.reviewed_at), 'PPP')}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
