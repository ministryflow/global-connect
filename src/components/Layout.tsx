import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useAuth } from '@/contexts/AuthContext';
import { LogOut, LayoutDashboard, Building2, Users as GroupIcon, UserCog, Settings as SettingsIcon, ClipboardList, Calendar, DollarSign } from 'lucide-react';
import { NavLink } from './NavLink';
import { usePermissions } from '@/hooks/usePermissions';
interface LayoutProps {
  children: ReactNode;
}
export const Layout = ({
  children
}: LayoutProps) => {
  const {
    t
  } = useTranslation();
  const navigate = useNavigate();
  const {
    signOut,
    user
  } = useAuth();
  
  const { data: permissions, isLoading: permissionsLoading } = usePermissions();
  
  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };
  
  // Base navigation items available to all roles
  const baseNavItems = [{
    to: '/',
    icon: LayoutDashboard,
    label: t('nav.dashboard')
  }];

  // Build navigation based on permissions
  const allNavItems = [...baseNavItems];

  if (permissions) {
    // Groups - All roles can see groups (but data will be filtered)
    allNavItems.push({
      to: '/groups',
      icon: GroupIcon,
      label: t('nav.groups')
    });

    // Events - All roles can see events (but data will be filtered)
    allNavItems.push({
      to: '/events',
      icon: Calendar,
      label: t('nav.events')
    });

    // People - All roles can see people (but data will be filtered)
    allNavItems.push({
      to: '/people',
      icon: UserCog,
      label: t('nav.people')
    });

    // Applications - Only site leaders and above
    if (permissions.isSiteLeader || permissions.isCountryLeader || permissions.isMasterAdmin) {
      allNavItems.push({
        to: '/applications',
        icon: ClipboardList,
        label: t('nav.applications')
      });
    }

    // Purchase Requests - Only site leaders and above  
    if (permissions.isSiteLeader || permissions.isCountryLeader || permissions.isMasterAdmin) {
      allNavItems.push({
        to: '/purchase-requests',
        icon: DollarSign,
        label: 'Purchase Requests'
      });
    }

    // Settings - Only master admins
    if (permissions.isMasterAdmin) {
      allNavItems.push({
        to: '/settings',
        icon: SettingsIcon,
        label: t('nav.settings')
      });
    }
  }

  // Show loading state while permissions are being fetched
  if (permissionsLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return <div className="flex min-h-screen flex-col bg-background">
      {/* Top Header with Navigation */}
      <header className="flex h-16 items-center justify-between gap-6 border-b border-border bg-card px-6">
        <div className="flex items-center gap-8">
          <h1 className="text-lg font-semibold text-foreground">Launch Club</h1>
          
          <nav className="flex items-center gap-1">
            {allNavItems.map(({
              to,
              icon: Icon,
              label
            }) => (
              <NavLink
                key={to}
                to={to}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                activeClassName="bg-accent text-accent-foreground"
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          <Button variant="ghost" size="icon" onClick={handleLogout}>
            <LogOut className="h-5 w-5" />
          </Button>
        </div>
      </header>

      {/* Full-width Page content */}
      <main className="flex-1 p-6">
        {children}
      </main>
    </div>;
};