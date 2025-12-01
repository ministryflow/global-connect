import { ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { LucideIcon } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface DashboardWidgetProps {
  title: string;
  value?: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  iconColor?: string;
  children?: ReactNode;
  isLoading?: boolean;
  trend?: {
    value: number;
    isPositive: boolean;
    label: string;
  };
  className?: string;
}

export const DashboardWidget = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = 'text-primary',
  children,
  isLoading,
  trend,
  className,
}: DashboardWidgetProps) => {
  if (isLoading) {
    return (
      <Card className={className}>
        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {title}
          </CardTitle>
          {Icon && <Skeleton className="h-5 w-5" />}
        </CardHeader>
        <CardContent>
          <Skeleton className="h-8 w-20 mb-2" />
          {subtitle && <Skeleton className="h-4 w-16" />}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`transition-all hover:shadow-md ${className}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        {Icon && <Icon className={`h-5 w-5 ${iconColor}`} />}
      </CardHeader>
      <CardContent>
        {value !== undefined ? (
          <div className="space-y-1">
            <div className="text-3xl font-bold text-foreground">{value}</div>
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
            {trend && (
              <div className={`flex items-center text-xs ${
                trend.isPositive ? 'text-green-600' : 'text-red-600'
              }`}>
                <span className="mr-1">
                  {trend.isPositive ? '↗' : '↘'}
                </span>
                <span className="font-medium">{trend.value}%</span>
                <span className="ml-1 text-muted-foreground">{trend.label}</span>
              </div>
            )}
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
};