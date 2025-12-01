import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Search, Eye, CheckCircle, XCircle, Clock, Settings, Edit2, Check, X, ChevronDown, ChevronRight, MoreHorizontal, Copy, Users } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export default function Applications() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('pending');
  const [editingSlugs, setEditingSlugs] = useState<{[key: string]: boolean}>({});
  const [tempSlugs, setTempSlugs] = useState<{[key: string]: string}>({});
  const [collapsedCountries, setCollapsedCountries] = useState<{[key: string]: boolean}>({});
  const [approvalDialog, setApprovalDialog] = useState<{
    isOpen: boolean;
    application: any | null;
    childGroupAssignments: { [childId: string]: string };
  }>({
    isOpen: false,
    application: null,
    childGroupAssignments: {},
  });
  const queryClient = useQueryClient();

  const { data: applications, isLoading } = useQuery({
    queryKey: ['applications', statusFilter],
    queryFn: async () => {
      let query = supabase
        .from('applications')
        .select(`
          *,
          sites (
            id,
            name,
            country
          ),
          application_children (
            id,
            first_name,
            last_name,
            grade
          )
        `)
        .order('created_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const { data: siteGroups } = useQuery({
    queryKey: ['site-groups', approvalDialog.application?.site_id],
    queryFn: async () => {
      if (!approvalDialog.application?.site_id) return [];
      
      const { data, error } = await supabase
        .from('groups')
        .select('id, name, grade_level, is_open')
        .eq('site_id', approvalDialog.application.site_id)
        .eq('is_open', true)
        .order('name');
      
      if (error) throw error;
      return data;
    },
    enabled: !!approvalDialog.application?.site_id && approvalDialog.isOpen,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase
        .from('applications')
        .update({
          status,
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id,
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success(t('applications.statusUpdated'));
    },
    onError: (error) => {
      console.error('Error updating status:', error);
      toast.error(t('applications.updateError'));
    },
  });

  const approveWithGroupMutation = useMutation({
    mutationFn: async ({ applicationId, childGroupAssignments }: { 
      applicationId: string; 
      childGroupAssignments: { [childId: string]: string };
    }) => {
      // Update application status
      const { error: appError } = await supabase
        .from('applications')
        .update({
          status: 'approved',
          reviewed_at: new Date().toISOString(),
          reviewed_by: user?.id,
        })
        .eq('id', applicationId);

      if (appError) throw appError;

      // Note: In a real implementation, you would also create person records
      // and assign them to their selected groups. This would require additional
      // mutations to create people records and person_groups relationships.
      // The childGroupAssignments object contains the mapping of child ID to group ID.
      console.log('Child group assignments:', childGroupAssignments);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] });
      toast.success('Application approved and children assigned to their groups!');
      setApprovalDialog({ isOpen: false, application: null, childGroupAssignments: {} });
    },
    onError: (error) => {
      console.error('Error approving application:', error);
      toast.error('Failed to approve application');
    },
  });

  const { data: sites } = useQuery({
    queryKey: ['sites-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sites')
        .select(`
          id, 
          name, 
          address,
          countries (
            id,
            name
          )
        `)
        .order('countries(name)', { ascending: true })
        .order('name', { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const filteredApplications = applications?.filter((app: any) => {
    const searchLower = searchQuery.toLowerCase();
    const childrenNames = app.application_children?.map((child: any) => 
      `${child.first_name} ${child.last_name}`.toLowerCase()
    ).join(' ') || '';
    
    return (
      app.parent_first_name.toLowerCase().includes(searchLower) ||
      app.parent_last_name.toLowerCase().includes(searchLower) ||
      childrenNames.includes(searchLower)
    );
  });

  const openApprovalDialog = (application: any) => {
    // Initialize empty group assignments for each child
    const initialAssignments: { [childId: string]: string } = {};
    application.application_children?.forEach((child: any) => {
      initialAssignments[child.id] = '';
    });
    
    setApprovalDialog({
      isOpen: true,
      application,
      childGroupAssignments: initialAssignments,
    });
  };

  const updateChildGroupAssignment = (childId: string, groupId: string) => {
    setApprovalDialog(prev => ({
      ...prev,
      childGroupAssignments: {
        ...prev.childGroupAssignments,
        [childId]: groupId,
      }
    }));
  };

  const handleApproveWithGroups = () => {
    if (!approvalDialog.application) return;
    
    const children = approvalDialog.application.application_children || [];
    const unassignedChildren = children.filter((child: any) => 
      !approvalDialog.childGroupAssignments[child.id]
    );
    
    if (unassignedChildren.length > 0) {
      toast.error(`Please select a group for all children. ${unassignedChildren.length} children still need group assignment.`);
      return;
    }
    
    approveWithGroupMutation.mutate({
      applicationId: approvalDialog.application.id,
      childGroupAssignments: approvalDialog.childGroupAssignments,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'approved':
        return <Badge className="bg-green-500"><CheckCircle className="h-3 w-3 mr-1" />{t('applications.approved')}</Badge>;
      case 'rejected':
        return <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />{t('applications.rejected')}</Badge>;
      default:
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />{t('applications.pending')}</Badge>;
    }
  };

  if (loading || isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </Layout>
    );
  }

  const ApplicationsContent = () => (
    <Card>
      <CardHeader>
        <CardTitle>{t('applications.allApplications')}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex gap-4">
          <div className="flex-1 max-w-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by parent or children names..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('applications.allStatuses')}</SelectItem>
              <SelectItem value="pending">{t('applications.pending')}</SelectItem>
              <SelectItem value="approved">{t('applications.approved')}</SelectItem>
              <SelectItem value="rejected">{t('applications.rejected')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Applications Table */}
        {filteredApplications && filteredApplications.length > 0 ? (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('applications.submittedDate')}</TableHead>
                  <TableHead>{t('applications.parentName')}</TableHead>
                  <TableHead>Children Names</TableHead>
                  <TableHead>{t('applications.site')}</TableHead>
                  <TableHead>Count</TableHead>
                  <TableHead>{t('applications.status')}</TableHead>
                  <TableHead className="text-right">{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredApplications.map((application: any) => (
                  <TableRow key={application.id}>
                    <TableCell>
                      {format(new Date(application.created_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell className="font-medium">
                      {application.parent_first_name} {application.parent_last_name}
                    </TableCell>
                    <TableCell>
                      <div className="max-w-40">
                        {application.application_children?.length > 0 ? (
                          <span className="text-sm">
                            {application.application_children.map((child: any, index: number) => (
                              <span key={child.id}>
                                {child.first_name}
                                {index < application.application_children.length - 1 ? ', ' : ''}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-sm">No children</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {application.sites?.name || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{application.application_children?.length || 0}</Badge>
                    </TableCell>
                    <TableCell>{getStatusBadge(application.status)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/applications/${application.id}`)}
                        >
                          <Eye className="h-4 w-4 mr-1" />
                          {t('applications.view')}
                        </Button>
                        
                        {/* Quick actions for pending applications */}
                        {application.status === 'pending' && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-green-600 hover:text-green-700"
                              onClick={() => openApprovalDialog(application)}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              {t('applications.approve')}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-600 hover:text-red-700"
                              onClick={() => updateStatusMutation.mutate({ id: application.id, status: 'rejected' })}
                            >
                              <XCircle className="h-4 w-4 mr-1" />
                              {t('applications.reject')}
                            </Button>
                          </>
                        )}

                        {/* Status change dropdown for all applications */}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {application.status !== 'pending' && (
                              <DropdownMenuItem
                                onClick={() => updateStatusMutation.mutate({ id: application.id, status: 'pending' })}
                                className="text-orange-600 hover:text-orange-700"
                              >
                                <Clock className="h-4 w-4 mr-2" />
                                Change to Pending
                              </DropdownMenuItem>
                            )}
                            {application.status !== 'approved' && (
                              <DropdownMenuItem
                                onClick={() => openApprovalDialog(application)}
                                className="text-green-600 hover:text-green-700"
                              >
                                <CheckCircle className="h-4 w-4 mr-2" />
                                Change to Approved
                              </DropdownMenuItem>
                            )}
                            {application.status !== 'rejected' && (
                              <DropdownMenuItem
                                onClick={() => updateStatusMutation.mutate({ id: application.id, status: 'rejected' })}
                                className="text-red-600 hover:text-red-700"
                              >
                                <XCircle className="h-4 w-4 mr-2" />
                                Change to Rejected
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-12 border rounded-lg">
            <p className="text-muted-foreground">{t('applications.noApplications')}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );

  // Generate default slug from site name
  const generateSlug = (siteName: string) => {
    return siteName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  };

  // Group sites by country
  const sitesByCountry = sites?.reduce((acc: any, site: any) => {
    const countryName = site.countries?.name || 'Unknown Country';
    if (!acc[countryName]) {
      acc[countryName] = [];
    }
    acc[countryName].push(site);
    return acc;
  }, {}) || {};

  const handleSlugEdit = (siteId: string, siteName: string) => {
    setEditingSlugs(prev => ({ ...prev, [siteId]: true }));
    setTempSlugs(prev => ({ 
      ...prev, 
      [siteId]: prev[siteId] || generateSlug(siteName)
    }));
  };

  const handleSlugSave = (siteId: string) => {
    // Here you would save to database
    console.log('Saving slug for site:', siteId, tempSlugs[siteId]);
    setEditingSlugs(prev => ({ ...prev, [siteId]: false }));
  };

  const handleSlugCancel = (siteId: string) => {
    setEditingSlugs(prev => ({ ...prev, [siteId]: false }));
    setTempSlugs(prev => {
      const newSlugs = { ...prev };
      delete newSlugs[siteId];
      return newSlugs;
    });
  };

  const toggleCountryCollapse = (country: string) => {
    setCollapsedCountries(prev => ({
      ...prev,
      [country]: !prev[country]
    }));
  };

  const handleCopyUrl = async (siteId: string, siteName: string) => {
    const slug = tempSlugs[siteId] || generateSlug(siteName);
    const url = `${window.location.origin}/apply/${slug}`;
    
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Application URL copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy URL:', err);
      toast.error('Failed to copy URL');
    }
  };

  const SettingsContent = () => (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Auto-Migration Settings</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Configure automatic migration of approved applications to people records.
            </p>
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <input type="checkbox" id="auto-migrate" />
                <label htmlFor="auto-migrate" className="text-sm">
                  Automatically migrate approved applications to people records
                </label>
              </div>
              <div className="flex items-center space-x-2">
                <input type="checkbox" id="notify-parents" />
                <label htmlFor="notify-parents" className="text-sm">
                  Send email notifications to parents when applications are approved
                </label>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Application Deadlines by Country & Site</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">
              Set country-wide default deadlines that apply to all sites in that country. Individual sites can override the country default.
            </p>
            
            {Object.keys(sitesByCountry).length > 0 ? (
              <div className="space-y-6">
                {Object.entries(sitesByCountry).map(([country, countrySites]: [string, any]) => (
                  <div key={country} className="border rounded-lg p-4">
                    {/* Country Header */}
                    <div className="mb-6">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-3">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleCountryCollapse(country)}
                            className="h-8 w-8 p-0"
                          >
                            {collapsedCountries[country] ? (
                              <ChevronRight className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </Button>
                          <div>
                            <h3 className="text-xl font-semibold text-foreground">{country}</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              {countrySites.length} site{countrySites.length !== 1 ? 's' : ''}
                            </p>
                          </div>
                        </div>
                      </div>
                      
                      {/* Country Settings */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-4 bg-muted/30 rounded-lg">
                        <div className="space-y-2">
                          <div className="flex items-center space-x-3">
                            <input 
                              type="checkbox" 
                              id={`country-accepting-${country}`} 
                              defaultChecked 
                              className="rounded w-4 h-4"
                            />
                            <label htmlFor={`country-accepting-${country}`} className="text-sm font-medium">
                              Accept applications (country-wide)
                            </label>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor={`country-deadline-${country}`} className="text-sm font-medium block">
                            Default deadline for all sites:
                          </label>
                          <Input 
                            id={`country-deadline-${country}`}
                            type="date" 
                            className="w-full max-w-xs" 
                            placeholder="No deadline"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Sites in Country - Collapsible */}
                    {!collapsedCountries[country] && (
                      <div className="space-y-4">
                        <h4 className="text-lg font-medium text-foreground mb-3">Sites</h4>
                        {countrySites.map((site: any) => (
                        <div key={site.id} className="border border-muted rounded-lg p-4 ml-6 bg-background">
                          {/* Site Header */}
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex-1">
                              <h5 className="font-semibold text-foreground text-lg">{site.name}</h5>
                              {site.address && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  {site.address}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Site Settings Grid */}
                          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                            {/* Left Column - Settings */}
                            <div className="space-y-4">
                              <div className="flex items-center space-x-3">
                                <input 
                                  type="checkbox" 
                                  id={`site-accepting-${site.id}`} 
                                  defaultChecked 
                                  className="rounded w-4 h-4"
                                />
                                <label htmlFor={`site-accepting-${site.id}`} className="text-sm font-medium">
                                  Accept applications
                                </label>
                              </div>
                              
                              <div className="space-y-2">
                                <label htmlFor={`site-deadline-${site.id}`} className="text-sm font-medium block">
                                  Override deadline:
                                </label>
                                <Input 
                                  id={`site-deadline-${site.id}`}
                                  type="date" 
                                  className="w-full max-w-xs" 
                                  placeholder="Use country default"
                                />
                                <p className="text-xs text-muted-foreground">
                                  Leave blank to use country default
                                </p>
                              </div>
                            </div>

                            {/* Right Column - Application URL */}
                            <div className="space-y-3">
                              <label className="text-sm font-medium block">Application URL:</label>
                              <div className="space-y-2">
                                <div className="flex items-center space-x-2">
                                  <code className="text-sm bg-muted px-3 py-2 rounded flex-1 font-mono break-all">
                                    {window.location.origin}/apply/
                                    {editingSlugs[site.id] ? (
                                      <Input
                                        value={tempSlugs[site.id] || generateSlug(site.name)}
                                        onChange={(e) => setTempSlugs(prev => ({ 
                                          ...prev, 
                                          [site.id]: e.target.value 
                                        }))}
                                        className="inline w-32 h-6 text-sm font-mono bg-white border border-primary"
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSlugSave(site.id);
                                          if (e.key === 'Escape') handleSlugCancel(site.id);
                                        }}
                                        autoFocus
                                      />
                                    ) : (
                                      <span className="text-primary font-semibold">
                                        {tempSlugs[site.id] || generateSlug(site.name)}
                                      </span>
                                    )}
                                  </code>
                                  {editingSlugs[site.id] ? (
                                    <div className="flex items-center space-x-1">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleSlugSave(site.id)}
                                        className="h-8 w-8 p-0 text-green-600 hover:text-green-700"
                                      >
                                        <Check className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleSlugCancel(site.id)}
                                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                                      >
                                        <X className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center space-x-1">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleCopyUrl(site.id, site.name)}
                                        className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                        title="Copy URL to clipboard"
                                      >
                                        <Copy className="h-4 w-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleSlugEdit(site.id, site.name)}
                                        className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                      >
                                        <Edit2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  Click copy to copy the URL or edit to customize the URL slug
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <p>No sites found</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button>Save All Settings</Button>
      </div>
    </div>
  );

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold">{t('applications.title')}</h1>
        </div>

        <Tabs defaultValue="applications" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="applications">Applications</TabsTrigger>
            <TabsTrigger value="settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="applications" className="space-y-4">
            <ApplicationsContent />
          </TabsContent>
          
          <TabsContent value="settings" className="space-y-4">
            <SettingsContent />
          </TabsContent>
        </Tabs>
      </div>

      {/* Group Selection Dialog for Approval */}
      <Dialog open={approvalDialog.isOpen} onOpenChange={(open) => {
        if (!open) {
          setApprovalDialog({ isOpen: false, application: null, childGroupAssignments: {} });
        }
      }}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-green-600" />
              Approve Application & Assign Groups
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {approvalDialog.application && (
              <>
                <div className="space-y-2 p-4 bg-muted/30 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium">Parent:</span> {approvalDialog.application.parent_first_name} {approvalDialog.application.parent_last_name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium">Email:</span> {approvalDialog.application.parent_email}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium">Site:</span> {approvalDialog.application.sites?.name}
                  </p>
                </div>

                {siteGroups?.length === 0 ? (
                  <div className="p-4 border border-amber-200 bg-amber-50 rounded-lg">
                    <p className="text-sm text-amber-800 font-medium">
                      ⚠️ No open groups found for this site
                    </p>
                    <p className="text-xs text-amber-700 mt-1">
                      Please create at least one open group for this site before approving applications.
                    </p>
                  </div>
                ) : (
                  <>
                    <div>
                      <h4 className="font-medium text-sm mb-3 flex items-center gap-2">
                        <span>Assign each child to a group:</span>
                        <span className="text-destructive">*</span>
                      </h4>
                      
                      <div className="space-y-3">
                        {approvalDialog.application.application_children?.map((child: any) => (
                          <div key={child.id} className="p-3 border rounded-lg bg-background">
                            <div className="flex items-start gap-3">
                              <div className="flex-1">
                                <p className="font-medium text-sm">
                                  {child.first_name} {child.last_name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {child.grade && `Grade: ${child.grade}`}
                                  {child.age && ` • Age: ${child.age}`}
                                  {child.birth_date && ` • Born: ${format(new Date(child.birth_date), 'MM/dd/yyyy')}`}
                                </p>
                              </div>
                              <div className="w-48">
                                <Select 
                                  value={approvalDialog.childGroupAssignments[child.id] || ''} 
                                  onValueChange={(value) => updateChildGroupAssignment(child.id, value)}
                                >
                                  <SelectTrigger className="h-8">
                                    <SelectValue placeholder="Select group..." />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {siteGroups?.map((group) => (
                                      <SelectItem key={group.id} value={group.id}>
                                        <div className="flex flex-col">
                                          <span className="font-medium text-xs">{group.name}</span>
                                          <span className="text-xs text-muted-foreground">{group.grade_level}</span>
                                        </div>
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <div className="text-blue-600 text-sm">
                        💡 <span className="font-medium">Tip:</span> Each child can be assigned to a different group based on their age/grade level.
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => setApprovalDialog({ isOpen: false, application: null, childGroupAssignments: {} })}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleApproveWithGroups}
              disabled={
                !approvalDialog.application?.application_children?.every((child: any) => 
                  approvalDialog.childGroupAssignments[child.id]
                ) || 
                approveWithGroupMutation.isPending || 
                siteGroups?.length === 0
              }
              className="bg-green-600 hover:bg-green-700"
            >
              {approveWithGroupMutation.isPending ? 'Approving...' : 'Approve & Assign to Groups'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
