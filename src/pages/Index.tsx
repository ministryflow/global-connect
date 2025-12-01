import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Layout } from '@/components/Layout';
import { useAuth } from '@/contexts/AuthContext';
import { DashboardFilters, DashboardFilters as FiltersType } from '@/components/dashboard/DashboardFilters';
import { DashboardStats } from '@/components/dashboard/DashboardStats';
import { DemographicsWidget } from '@/components/dashboard/DemographicsWidget';
import { AttendanceWidget } from '@/components/dashboard/AttendanceWidget';
import { ApplicationsWidget } from '@/components/dashboard/ApplicationsWidget';

const Index = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [filters, setFilters] = useState<FiltersType>({});

  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  if (loading || !user) {
    return null;
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Filters */}
        <DashboardFilters 
          filters={filters} 
          onFiltersChange={setFilters} 
        />

        {/* Main Stats */}
        <DashboardStats filters={filters} />

        {/* Demographics */}
        <DemographicsWidget filters={filters} />

        {/* Applications */}
        <ApplicationsWidget filters={filters} />

        {/* Attendance Trends */}
        <AttendanceWidget filters={filters} />
      </div>
    </Layout>
  );
};

export default Index;
