'use client';

import { usePathname } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import Link from 'next/link';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar';
import {
  Package,
  PackageOpen,
  FolderTree,
  LayoutGrid,
  Tag,
  ShoppingCart,
  CreditCard,
  RotateCcw,
  Warehouse,
  Boxes,
  DollarSign,
  List,
  Percent,
  Ticket,
  Receipt,
  Truck,
  FileText,
  Settings,
  Webhook,
  Bell,
  ScrollText,
  LayoutDashboard,
  CircleHelp,
} from 'lucide-react';

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

function useNavGroups(): NavGroup[] {
  const t = useTranslations('nav');

  return [
    {
      label: '',
      items: [{ title: t('dashboard'), href: '/dashboard', icon: LayoutDashboard }],
    },
    {
      label: t('catalog'),
      items: [
        { title: t('products'), href: '/products', icon: Package },
        { title: t('categories'), href: '/categories', icon: FolderTree },
        { title: t('collections'), href: '/collections', icon: LayoutGrid },
        { title: t('bundles'), href: '/bundles', icon: PackageOpen },
        { title: t('attributes'), href: '/attributes', icon: Tag },
      ],
    },
    {
      label: t('sales'),
      items: [
        { title: t('orders'), href: '/orders', icon: ShoppingCart },
        { title: t('payments'), href: '/payments', icon: CreditCard },
        { title: t('returns'), href: '/returns', icon: RotateCcw },
      ],
    },
    {
      label: t('inventory'),
      items: [
        { title: t('stockOverview'), href: '/inventory', icon: Boxes },
        { title: t('warehouses'), href: '/inventory/warehouses', icon: Warehouse },
      ],
    },
    {
      label: t('pricing'),
      items: [
        { title: t('currencies'), href: '/pricing/currencies', icon: DollarSign },
        { title: t('priceLists'), href: '/pricing/price-lists', icon: List },
        { title: t('discounts'), href: '/pricing/discounts', icon: Percent },
        { title: t('coupons'), href: '/pricing/coupons', icon: Ticket },
        { title: t('tax'), href: '/pricing/tax', icon: Receipt },
      ],
    },
    {
      label: t('shipping'),
      items: [
        { title: t('zonesAndMethods'), href: '/shipping', icon: Truck },
        { title: t('carriers'), href: '/shipping/carriers', icon: Package },
      ],
    },
    {
      label: t('content'),
      items: [{ title: t('pages'), href: '/content/pages', icon: FileText }],
    },
    {
      label: t('system'),
      items: [
        { title: t('settings'), href: '/settings', icon: Settings },
        { title: t('webhooks'), href: '/webhooks', icon: Webhook },
        { title: t('notifications'), href: '/notifications', icon: Bell },
        { title: t('eventLogs'), href: '/event-logs', icon: ScrollText },
      ],
    },
    {
      label: t('help'),
      items: [{ title: t('howto'), href: '/howto', icon: CircleHelp }],
    },
  ];
}

export function AppSidebar() {
  const pathname = usePathname();
  const locale = useLocale();
  const navGroups = useNavGroups();

  function isActive(href: string): boolean {
    const fullPath = `/${locale}${href}`;
    return pathname === fullPath || pathname.startsWith(`${fullPath}/`);
  }

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b px-4 py-3">
        <Link
          href={`/${locale}/dashboard`}
          className="flex items-center group-data-[collapsible=icon]:justify-center"
        >
          <span className="text-lg font-semibold">
            <span className="group-data-[collapsible=icon]:hidden">EFluxCom</span>
            <span className="hidden group-data-[collapsible=icon]:inline">E</span>
          </span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label || 'main'}>
            {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive(item.href)} tooltip={item.title}>
                      <Link href={`/${locale}${item.href}`}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
