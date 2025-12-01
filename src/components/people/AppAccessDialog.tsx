import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface AppAccessDialogProps {
  isChild: boolean;
  isMasterAdmin: boolean;
  hasAppAccess: boolean;
  setHasAppAccess: (value: boolean) => void;
  appEmail: string;
  setAppEmail: (value: string) => void;
  appRole: string;
  setAppRole: (value: string) => void;
  appSiteId: string;
  setAppSiteId: (value: string) => void;
  appCountryIds: string[];
  setAppCountryIds: (value: string[]) => void;
  appPhone: string;
  setAppPhone: (value: string) => void;
  sites: any[] | undefined;
  countries: any[] | undefined;
  hasExistingUser: boolean;
  isCurrentUser: boolean;
}

export const AppAccessDialog = ({
  isChild,
  isMasterAdmin,
  hasAppAccess,
  setHasAppAccess,
  appEmail,
  setAppEmail,
  appRole,
  setAppRole,
  appSiteId,
  setAppSiteId,
  appCountryIds,
  setAppCountryIds,
  appPhone,
  setAppPhone,
  sites,
  countries,
  hasExistingUser,
  isCurrentUser,
}: AppAccessDialogProps) => {
  const { t } = useTranslation();

  if (isChild || !isMasterAdmin) return null;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <ShieldCheck className="h-4 w-4" />
          {t('people.appAccess')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('people.appAccess')}</DialogTitle>
          <DialogDescription>
            Manage system access and role permissions for this person
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex items-center space-x-2">
            <Checkbox
              id="has-app-access"
              checked={hasAppAccess}
              onCheckedChange={(checked) => setHasAppAccess(checked as boolean)}
              disabled={isCurrentUser}
            />
            <label
              htmlFor="has-app-access"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              {t('people.grantAppAccess')}
            </label>
          </div>

          {hasAppAccess && (
            <div className="space-y-4 pt-4">
              {!hasExistingUser && (
                <div className="space-y-2">
                  <Label htmlFor="app-email">{t('people.appEmail')}</Label>
                  <Input
                    id="app-email"
                    type="email"
                    value={appEmail}
                    onChange={(e) => setAppEmail(e.target.value)}
                    placeholder="user@example.com"
                    required
                  />
                  <p className="text-xs text-muted-foreground">
                    {t('people.passwordResetNote')}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="app-role">{t('people.appRole')}</Label>
                <Select value={appRole} onValueChange={setAppRole}>
                  <SelectTrigger id="app-role">
                    <SelectValue placeholder={t('people.selectRole')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="master_admin">{t('roles.master_admin')}</SelectItem>
                    <SelectItem value="country_leader">{t('roles.country_leader')}</SelectItem>
                    <SelectItem value="site_leader">{t('roles.site_leader')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {appRole === 'country_leader' && (
                <div className="space-y-2">
                  <Label>Assigned Countries</Label>
                  <div className="border rounded-md p-3 space-y-2 max-h-48 overflow-y-auto">
                    {countries && countries.length > 0 ? (
                      countries.map((country) => (
                        <div key={country.id} className="flex items-center space-x-2">
                          <Checkbox
                            id={`country-${country.id}`}
                            checked={appCountryIds.includes(country.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setAppCountryIds([...appCountryIds, country.id]);
                              } else {
                                setAppCountryIds(appCountryIds.filter(id => id !== country.id));
                              }
                            }}
                          />
                          <label
                            htmlFor={`country-${country.id}`}
                            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                          >
                            {country.name}
                          </label>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No countries available</p>
                    )}
                  </div>
                </div>
              )}

              {appRole === 'site_leader' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="app-site">{t('people.appSite')}</Label>
                    <Select value={appSiteId} onValueChange={setAppSiteId}>
                      <SelectTrigger id="app-site">
                        <SelectValue placeholder={t('people.selectSite')} />
                      </SelectTrigger>
                      <SelectContent>
                        {sites?.map((site) => (
                          <SelectItem key={site.id} value={site.id}>
                            {site.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="app-phone">{t('people.appPhone')}</Label>
                    <Input
                      id="app-phone"
                      type="tel"
                      value={appPhone}
                      onChange={(e) => setAppPhone(e.target.value)}
                      placeholder="Phone number"
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
