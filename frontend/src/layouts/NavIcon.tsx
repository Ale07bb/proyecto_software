import {
  LayoutDashboard, Pill, Boxes, AlertTriangle, Truck, ShoppingCart,
  Building2, RefreshCw, Tag, Receipt, History, BookOpen, BarChart3,
  Bell, Fingerprint, Database, Users, ShieldCheck, HelpCircle
} from 'lucide-react';

interface Props {
  nombre: string;
  className?: string;
}

const ICONOS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutDashboard, Pill, Boxes, AlertTriangle, Truck, ShoppingCart,
  Building2, RefreshCw, Tag, Receipt, History, BookOpen, BarChart3,
  Bell, Fingerprint, Database, Users, ShieldCheck
};

export function NavIcon({ nombre, className = 'w-4 h-4 shrink-0' }: Props) {
  const Icono = ICONOS[nombre] ?? HelpCircle;
  return <Icono className={className} aria-hidden="true" />;
}
