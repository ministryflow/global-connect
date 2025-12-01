import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, XCircle, Edit, ExternalLink, Search, Filter, DollarSign } from 'lucide-react';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

const PurchaseRequests = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [siteFilter, setSiteFilter] = useState<string>('all');

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  // Fetch countries data
  const { data: countries } = useQuery({
    queryKey: ['countries'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('countries')
        .select('id, name')
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch sites data
  const { data: sites } = useQuery({
    queryKey: ['sites'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sites')
        .select(`
          id,
          name,
          country_id,
          countries (
            id,
            name
          )
        `)
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Fetch groups data
  const { data: groups } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('groups')
        .select(`
          id,
          name,
          site_id,
          sites!inner (
            id,
            name,
            country_id,
            countries (
              id,
              name
            )
          )
        `)
        .order('name');
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Get mock data with real site/country/group relationships
  const getMockPurchaseRequests = () => {
    if (!sites || !countries || !groups) return [];
    
    // Helper function to find site and country info
    const findSiteInfo = (siteName: string) => {
      const site = sites.find(s => s.name.includes(siteName.split(' ')[0]));
      return site ? {
        siteId: site.id,
        siteName: site.name,
        countryId: site.country_id,
        countryName: site.countries?.name || 'Unknown'
      } : null;
    };

    // Helper function to find group info
    const findGroupInfo = (groupName: string) => {
      const group = groups.find(g => g.name.toLowerCase().includes(groupName.toLowerCase().split(' ')[0]));
      return group ? {
        groupId: group.id,
        groupName: group.name,
        siteId: group.site_id
      } : null;
    };

    // Create mock requests mapped to real groups
    const baseRequests = [
      {
        id: '1',
        item: 'Art Supplies',
        description: 'Colored pencils, markers, and drawing paper for art activities',
        url: 'https://amazon.com/art-supplies-set',
        amount: 85.50,
        category: 'supplies',
        justification: 'Need supplies for upcoming art workshop with kids',
        status: 'pending',
        requestedBy: 'Sarah Johnson',
        requestedAt: '2024-12-01T10:30:00Z',
        reviewedBy: null,
        reviewedAt: null,
      },
      {
        id: '2',
        item: 'Soccer Balls',
        description: 'Set of 6 professional soccer balls for outdoor sports',
        url: 'https://nike.com/soccer-ball-set',
        amount: 180.00,
        category: 'equipment',
        justification: 'Current soccer balls are worn out and need replacement',
        status: 'approved',
        requestedBy: 'Carlos Martinez',
        requestedAt: '2024-11-30T14:20:00Z',
        reviewedBy: 'Jennifer Davis',
        reviewedAt: '2024-12-01T08:15:00Z',
      },
      {
        id: '3',
        item: 'Healthy Snacks',
        description: 'Granola bars, fruit cups, and crackers for weekly meetings',
        url: 'https://costco.com/healthy-snacks-variety-pack',
        amount: 42.75,
        category: 'snacks',
        justification: 'Weekly snack supply for afternoon program',
        status: 'approved',
        requestedBy: 'Lisa Rodriguez',
        requestedAt: '2024-11-28T16:45:00Z',
        reviewedBy: 'Jennifer Davis',
        reviewedAt: '2024-11-29T11:30:00Z',
      },
      {
        id: '4',
        item: 'Basketball Hoops',
        description: 'Portable basketball hoops for gymnasium activities',
        url: 'https://target.com/portable-basketball-hoops',
        amount: 250.99,
        category: 'equipment',
        justification: 'Need additional hoops for basketball program expansion',
        status: 'pending',
        requestedBy: 'Mike Thompson',
        requestedAt: '2024-12-01T09:15:00Z',
        reviewedBy: null,
        reviewedAt: null,
      },
      {
        id: '5',
        item: 'Science Experiment Kits',
        description: 'STEM learning kits for hands-on science activities',
        url: '',
        amount: 125.50,
        category: 'supplies',
        justification: 'Enhance STEM education with interactive learning materials',
        status: 'declined',
        requestedBy: 'Dr. Amy Chen',
        requestedAt: '2024-11-26T13:00:00Z',
        reviewedBy: 'Jennifer Davis',
        reviewedAt: '2024-11-27T10:45:00Z',
      },
      {
        id: '6',
        item: 'Musical Instruments',
        description: 'Ukuleles and keyboards for music therapy sessions',
        url: 'https://guitarcenter.com/beginner-instrument-bundle',
        amount: 350.00,
        category: 'equipment',
        justification: 'Music therapy proven to help with emotional development',
        status: 'pending',
        requestedBy: 'Maria Santos',
        requestedAt: '2024-12-01T11:45:00Z',
        reviewedBy: null,
        reviewedAt: null,
      },
      {
        id: '7',
        item: 'Field Trip Transportation',
        description: 'Bus rental for zoo field trip',
        url: '',
        amount: 450.00,
        category: 'field_trips',
        justification: 'Educational field trip to support biology curriculum',
        status: 'approved',
        requestedBy: 'James Wilson',
        requestedAt: '2024-11-29T15:30:00Z',
        reviewedBy: 'Regional Coordinator',
        reviewedAt: '2024-11-30T09:20:00Z',
      },
    ];

    // Map each request to real groups and their site/country info
    return baseRequests.map((request, index) => {
      const group = groups[index % groups.length]; // Cycle through available groups
      const site = sites.find(s => s.id === group.site_id);
      
      return {
        ...request,
        groupId: group.id,
        groupName: group.name,
        siteId: group.site_id,
        siteName: site?.name || 'Unknown Site',
        countryId: site?.country_id || '',
        countryName: site?.countries?.name || 'Unknown Country',
      };
    });
  };

  const mockAllPurchaseRequests = getMockPurchaseRequests();

  // Filter requests based on search and filters
  const filteredRequests = mockAllPurchaseRequests.filter(request => {
    const matchesSearch = !searchQuery || 
      request.item.toLowerCase().includes(searchQuery.toLowerCase()) ||
      request.requestedBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      request.groupName.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || request.status === statusFilter;
    const matchesCategory = categoryFilter === 'all' || request.category === categoryFilter;
    const matchesGroup = groupFilter === 'all' || request.groupId === groupFilter;
    const matchesCountry = countryFilter === 'all' || request.countryId === countryFilter;
    const matchesSite = siteFilter === 'all' || request.siteId === siteFilter;
    
    return matchesSearch && matchesStatus && matchesCategory && matchesGroup && matchesCountry && matchesSite;
  });

  // Calculate totals
  const totalRequests = filteredRequests.length;
  const pendingRequests = filteredRequests.filter(r => r.status === 'pending').length;
  const approvedRequests = filteredRequests.filter(r => r.status === 'approved').length;
  const totalApprovedAmount = filteredRequests
    .filter(r => r.status === 'approved')
    .reduce((sum, r) => sum + r.amount, 0);

  const handleApproveRequest = (requestId: string) => {
    console.log('Approving request:', requestId);
    // In real app, this would make an API call
  };

  const handleDeclineRequest = (requestId: string) => {
    console.log('Declining request:', requestId);
    // In real app, this would make an API call
  };

  const getFilteredGroups = () => {
    if (!groups) return [];
    
    // Filter groups based on selected country and/or site
    let filteredGroups = groups;
    
    if (countryFilter !== 'all') {
      filteredGroups = filteredGroups.filter(group => 
        group.sites?.country_id === countryFilter
      );
    }
    
    if (siteFilter !== 'all') {
      filteredGroups = filteredGroups.filter(group => 
        group.site_id === siteFilter
      );
    }
    
    return filteredGroups;
  };

  const getFilteredSites = () => {
    if (!sites) return [];
    
    // Filter sites based on selected country if any
    if (countryFilter === 'all') {
      return sites;
    }
    
    return sites.filter(site => site.country_id === countryFilter);
  };

  if (loading || !user) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Purchase Requests</h1>
            <p className="text-muted-foreground">Manage expense requests across all groups</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Total Approved This Month</p>
              <p className="text-2xl font-bold text-green-600">${totalApprovedAmount.toFixed(2)}</p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Requests</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalRequests}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
              <XCircle className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600">{pendingRequests}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">{approvedRequests}</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved Amount</CardTitle>
              <DollarSign className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">${totalApprovedAmount.toFixed(2)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-7">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search items, requestors, groups..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="declined">Declined</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="supplies">Supplies & Materials</SelectItem>
                  <SelectItem value="snacks">Snacks & Food</SelectItem>
                  <SelectItem value="equipment">Equipment</SelectItem>
                  <SelectItem value="field_trips">Field Trips</SelectItem>
                  <SelectItem value="activities">Activity Materials</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={countryFilter} onValueChange={(value) => {
                setCountryFilter(value);
                setSiteFilter('all'); // Reset site filter when country changes
                setGroupFilter('all'); // Reset group filter when country changes
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Country" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Countries</SelectItem>
                  {countries?.map(country => (
                    <SelectItem key={country.id} value={country.id}>
                      {country.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={siteFilter} onValueChange={(value) => {
                setSiteFilter(value);
                setGroupFilter('all'); // Reset group filter when site changes
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Site" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sites</SelectItem>
                  {getFilteredSites().map(site => (
                    <SelectItem key={site.id} value={site.id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Select value={groupFilter} onValueChange={setGroupFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="Group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Groups</SelectItem>
                  {getFilteredGroups().map(group => (
                    <SelectItem key={group.id} value={group.id}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <Button 
                variant="outline" 
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setCategoryFilter('all');
                  setCountryFilter('all');
                  setSiteFilter('all');
                  setGroupFilter('all');
                }}
              >
                Clear Filters
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Purchase Requests List */}
        <div className="space-y-4">
          {filteredRequests.length > 0 ? (
            filteredRequests.map((request) => (
              <Card key={request.id}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-start gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{request.item}</h3>
                            <Badge 
                              variant={
                                request.status === 'approved' 
                                  ? 'default' 
                                  : request.status === 'declined' 
                                  ? 'destructive' 
                                  : 'secondary'
                              }
                              className="capitalize"
                            >
                              {request.status}
                            </Badge>
                          </div>
                          
                          {request.description && (
                            <p className="text-muted-foreground mb-3">{request.description}</p>
                          )}
                          
                          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                            <div>
                              <span className="font-medium">Amount:</span>
                              <p className="text-lg font-semibold text-green-600">${request.amount.toFixed(2)}</p>
                            </div>
                            <div>
                              <span className="font-medium">Category:</span>
                              <p className="capitalize">{request.category.replace('_', ' ')}</p>
                            </div>
                            <div>
                              <span className="font-medium">Group:</span>
                              <p 
                                className="text-primary hover:underline cursor-pointer"
                                onClick={() => navigate(`/groups/${request.groupId}`)}
                              >
                                {request.groupName}
                              </p>
                            </div>
                            <div>
                              <span className="font-medium">Requested by:</span>
                              <p>{request.requestedBy}</p>
                            </div>
                            <div>
                              <span className="font-medium">Date:</span>
                              <p>{format(new Date(request.requestedAt), 'MMM dd, yyyy')}</p>
                            </div>
                          </div>

                          <div className="mt-3 text-sm">
                            <span className="font-medium">Location:</span>
                            <p className="text-muted-foreground">{request.siteName}, {request.countryName}</p>
                          </div>

                          {request.url && (
                            <div className="mt-3">
                              <span className="font-medium">Item URL:</span>
                              <a 
                                href={request.url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-primary hover:underline ml-2 inline-flex items-center gap-1"
                              >
                                View Product
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          )}

                          <div className="mt-3">
                            <span className="font-medium">Justification:</span>
                            <p className="text-muted-foreground">{request.justification}</p>
                          </div>

                          {request.reviewedBy && (
                            <div className="mt-3 pt-3 border-t">
                              <p className="text-sm text-muted-foreground">
                                {request.status === 'approved' ? 'Approved' : 'Declined'} by {request.reviewedBy} on {format(new Date(request.reviewedAt!), 'MMM dd, yyyy')}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 ml-4">
                      {request.status === 'pending' && (
                        <>
                          <Button 
                            size="sm" 
                            variant="default"
                            onClick={() => handleApproveRequest(request.id)}
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1" />
                            Approve
                          </Button>
                          <Button 
                            size="sm" 
                            variant="destructive"
                            onClick={() => handleDeclineRequest(request.id)}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Decline
                          </Button>
                        </>
                      )}
                      <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => navigate(`/groups/${request.groupId}?tab=purchases`)}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="text-center py-12">
                <DollarSign className="h-12 w-12 mx-auto mb-4 text-muted-foreground/50" />
                <p className="text-muted-foreground mb-4">No purchase requests found</p>
                <p className="text-sm text-muted-foreground">Try adjusting your filters or check back later</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default PurchaseRequests;