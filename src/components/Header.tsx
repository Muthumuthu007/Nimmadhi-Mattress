import { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  LogOut, FileText, Shield, Menu, X, Package,
  LayoutDashboard, PackageSearch, Factory, Droplet, ClipboardList, QrCode, FileMinus2
} from 'lucide-react';
import logo from '../assets/logo.png';

import { useAuth } from '../contexts/AuthContext';
import { usePermissions } from '../contexts/PermissionContext';
import { ThemeToggle } from './ThemeToggle';
import './Header.css';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
  visible: boolean;
}

export const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout, isAdmin, hasPermission, isAuthenticated } = useAuth();
  const { isDispatchedPageVisible } = usePermissions();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);

  function closeMenu() {
    menuRef.current?.close();
    setIsMenuOpen(false);
  }

  function openMenu() {
    menuRef.current?.showModal();
    setIsMenuOpen(true);
  }

  useEffect(() => {
    menuRef.current?.close();
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isMenuOpen]);

  const handleLogout = () => {
    closeMenu();
    logout();
    navigate('/login');
  };

  const navItems: NavItem[] = [
    {to:'/admin/product-availability',label:'Product Availability',icon:<PackageSearch className="h-4 w-4"/>,visible:isAdmin},
    { to: '/dashboard/grn',        label: 'GRN',        icon: <ClipboardList className="h-4 w-4" />, visible: hasPermission('grn') },
    { to: '/dashboard',            label: 'Dashboard',  icon: <LayoutDashboard className="h-4 w-4" />, end: true, visible: hasPermission('dashboard') },
    { to: '/dashboard/costing',    label: 'Costing',    icon: <Droplet className="h-4 w-4" />, visible: hasPermission('costing') },
    { to: '/dashboard/inventory',  label: 'Inventory',  icon: <PackageSearch className="h-4 w-4" />, visible: hasPermission('inventory') },
    { to: '/dashboard/production', label: 'Production', icon: <Factory className="h-4 w-4" />, visible: hasPermission('production') },
    { to: '/dashboard/outlet-product-codes', label: 'Outlet Product Codes', icon: <FileText className="h-4 w-4" />, visible: hasPermission('production') },
    { to: '/dashboard/factory-operations', label: 'Factory Operations', icon: <Factory className="h-4 w-4" />, visible: isAdmin || ['factory_delivery', 'factory_payments', 'factory_dispatch'].some(hasPermission) },
    { to: '/dashboard/factory-stock', label: 'Factory Stock', icon: <Package className="h-4 w-4" />, visible: isAuthenticated },
    { to: '/dashboard/qr-reprints', label: 'Reprint QR', icon: <QrCode className="h-4 w-4" />, visible: isAuthenticated },
    { to: '/dashboard/unit-tracking', label: 'QR Units', icon: <QrCode className="h-4 w-4" />, visible: hasPermission('production') },
    { to: '/dashboard/credit-note', label: 'Credit Note', icon: <FileMinus2 className="h-4 w-4" />, visible: hasPermission('production') },
    { to: '/dashboard/dispatched', label: 'Dispatched', icon: <Package className="h-4 w-4" />, visible: isDispatchedPageVisible && hasPermission('dispatch') },
    { to: '/dashboard/reports',    label: 'Reports',    icon: <FileText className="h-4 w-4" />, visible: hasPermission('reports') },
  ];

  const moduleLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-primary-100 text-gray-950 dark:bg-white/15 dark:text-white'
        : 'text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-white/10'
    }`;

  return (
    <>
      <header className="relative z-40 border-b-2 border-primary-600 bg-primary shadow-lg transition-colors dark:border-primary-500 dark:bg-gray-800">
        <div className="mx-auto flex min-h-16 w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={openMenu}
              aria-expanded={isMenuOpen}
              aria-controls="inventory-modules"
              aria-haspopup="dialog"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
              Modules
            </button>
            <img src={logo} alt="Nimmadhi Mattress" className="h-11 min-w-0 object-contain sm:h-14" />
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="scale-75 sm:scale-90"><ThemeToggle /></div>
            <button type="button" onClick={handleLogout} aria-label="Logout" title="Logout"
              className="inline-flex items-center gap-2 rounded-lg p-2 text-sm font-medium text-white hover:bg-white/15">
              <LogOut className="h-5 w-5" aria-hidden="true" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <dialog
        id="inventory-modules"
        ref={menuRef}
        aria-labelledby="inventory-modules-title"
        onClose={() => { if (!menuRef.current?.open) setIsMenuOpen(false); }}
        onClick={event => { if (event.target === event.currentTarget) closeMenu(); }}
        className="fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-none w-80 max-w-[90vw] overflow-hidden border-0 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-gray-950/50 dark:bg-gray-800 dark:text-white"
      >
        <div className="flex h-full flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-gray-700">
            <h2 id="inventory-modules-title" className="text-lg font-semibold">Inventory Modules</h2>
            <button type="button" onClick={closeMenu} aria-label="Close modules"
              className="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-white/10">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Inventory modules" className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-3">
            {navItems.filter(item => item.visible).map(item => (
              <NavLink key={item.to} to={item.to} end={item.end} className={moduleLinkClass} onClick={closeMenu}>
                {item.icon}
                {item.label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink to="/admin" end className={moduleLinkClass} onClick={closeMenu}>
                <Shield className="h-4 w-4" aria-hidden="true" />
                Admin Panel
              </NavLink>
            )}
          </nav>
        </div>
      </dialog>
    </>
  );
};
