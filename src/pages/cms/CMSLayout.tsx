import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/button';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, FileText, FolderOpen, Tags, Users, LogOut, Home, Menu, Settings, BookOpen, Image } from 'lucide-react';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useState } from 'react';

export default function CMSLayout() {
  const { user, role, loading, signOut, canManageUsers } = useAuth();
  const { t } = useTranslation();
  const { isRTL } = useLanguage();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">{t('common.loading')}</div>;
  }

  if (!user || !role) {
    return <Navigate to="/auth" replace />;
  }

  const navItems = [
    { href: '/cms', icon: LayoutDashboard, label: t('cms.dashboard'), exact: true },
    { href: '/cms/posts', icon: FileText, label: t('cms.posts') },
    { href: '/cms/media', icon: Image, label: isRTL ? 'الوسائط' : 'Media' },
    { href: '/cms/categories', icon: FolderOpen, label: t('cms.categories') },
    { href: '/cms/tags', icon: Tags, label: t('cms.tags') },
    ...(canManageUsers ? [
      { href: '/cms/users', icon: Users, label: t('cms.users') },
      { href: '/cms/pages', icon: BookOpen, label: isRTL ? 'الصفحات' : 'Pages' },
      { href: '/cms/settings', icon: Settings, label: isRTL ? 'الإعدادات' : 'Settings' },
    ] : []),
  ];

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return location.pathname === href;
    return location.pathname.startsWith(href);
  };

  const Sidebar = () => (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
      <div className="p-4 border-b border-sidebar-border">
        <h1 className="text-xl font-bold">{isRTL ? 'وكالة أنباء السويداء' : 'Swaida News Agency'}</h1>
        <p className="text-sm text-sidebar-foreground/70">{t('cms.dashboard')}</p>
      </div>
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            onClick={() => setIsSidebarOpen(false)}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
              isActive(item.href, item.exact)
                ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                : 'hover:bg-sidebar-accent'
            }`}
          >
            <item.icon className="h-5 w-5" />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-sidebar-border space-y-2">
        <Link to="/" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-sidebar-accent transition-colors">
          <Home className="h-5 w-5" />
          {t('nav.home')}
        </Link>
        <Button variant="ghost" className="w-full justify-start gap-3" onClick={signOut}>
          <LogOut className="h-5 w-5" />
          {t('nav.logout')}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 border-e">
        <Sidebar />
      </aside>

      {/* Mobile Sidebar */}
      <Sheet open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
        <SheetContent side={isRTL ? 'right' : 'left'} className="p-0 w-64">
          <Sidebar />
        </SheetContent>
      </Sheet>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        <header className="h-14 border-b flex items-center justify-between px-4">
          <Sheet>
            <SheetTrigger asChild className="lg:hidden">
              <Button variant="ghost" size="icon" onClick={() => setIsSidebarOpen(true)}>
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
          </Sheet>
          <div className="flex items-center gap-2 ms-auto">
            <LanguageToggle />
            <span className="text-sm text-muted-foreground">{t(`roles.${role}`)}</span>
          </div>
        </header>
        <main className="flex-1 p-6 bg-muted/30">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
