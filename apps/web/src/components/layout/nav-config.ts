import {
  BarChart3,
  FileText,
  LayoutGrid,
  Settings,
  Truck,
  Users,
  Wallet,
  ClipboardList,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  /** Shorter label for the phone tab bar. */
  short: string;
  icon: LucideIcon;
  /** Shown in the phone bottom bar (max 4; the rest go under "More"). */
  primary?: boolean;
}

// Labels follow the client's own workflow document.
export const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', short: 'Home', icon: LayoutGrid, primary: true },
  { href: '/consignments', label: 'Daily Vehicle Loaded', short: 'Consignment', icon: ClipboardList, primary: true },
  { href: '/invoices', label: 'Generate Invoice', short: 'Invoices', icon: FileText, primary: true },
  { href: '/transporter-details', label: 'Transporter Wise Details', short: 'Transporters', icon: Truck },
  { href: '/vendors', label: 'Create Vendor', short: 'Vendors', icon: Users },
  { href: '/payments', label: 'Payments', short: 'Payments', icon: Wallet, primary: true },
  { href: '/reports', label: 'Reports', short: 'Reports', icon: BarChart3 },
  { href: '/settings', label: 'Settings', short: 'Settings', icon: Settings },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
