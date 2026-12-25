import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { LanguageToggle } from '@/components/LanguageToggle';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from '@/components/ui/navigation-menu';
import { Menu, Search, User, X, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import snaLogo from '@/assets/sna-logo.jpg';
import { cn } from '@/lib/utils';

interface Category {
  id: string;
  name_en: string;
  name_ar: string;
  slug: string;
  parent_id: string | null;
  sort_order: number;
}

export function Header() {
  const { t } = useTranslation();
  const { language, isRTL } = useLanguage();
  const { user, signOut, role } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [expandedMobile, setExpandedMobile] = useState<string | null>(null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/posts?search=${encodeURIComponent(searchQuery.trim())}`);
      setIsSearchOpen(false);
      setSearchQuery('');
    }
  };

  const { data: categories } = useQuery({
    queryKey: ['nav-categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order');
      if (error) throw error;
      return data as Category[];
    },
  });

  const parentCategories = categories?.filter(c => !c.parent_id) || [];
  const getSubcategories = (parentId: string) =>
    categories?.filter(c => c.parent_id === parentId) || [];
  const getName = (cat: Category) => language === 'ar' ? cat.name_ar : cat.name_en;

  const mainNavLinks = [
    { href: '/', label: t('nav.home') },
    { href: '/posts', label: t('cms.posts') },
    { href: '/about', label: t('nav.about') },
    { href: '/contact', label: t('nav.contact') },
  ];

  const isActive = (href: string) => {
    if (href === '/') return location.pathname === '/';
    return location.pathname.startsWith(href.split('?')[0]);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
      {/* Top bar */}
      <div className="bg-primary text-primary-foreground">
        <div className="container flex h-10 items-center justify-between">
          <div className="flex items-center gap-4 text-sm">
            <span>{new Date().toLocaleDateString(isRTL ? 'ar-SA' : 'en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}</span>
          </div>
          <div className="flex items-center gap-2">
            <LanguageToggle />
            {user ? (
              <div className="flex items-center gap-2">
                {role && (
                  <Link to="/cms">
                    <Button variant="ghost" size="sm" className="text-primary-foreground hover:text-primary-foreground/80">
                      {t('nav.cms')}
                    </Button>
                  </Link>
                )}
                <Button 
                  variant="ghost" 
                  size="sm" 
                  onClick={signOut}
                  className="text-primary-foreground hover:text-primary-foreground/80"
                >
                  {t('nav.logout')}
                </Button>
              </div>
            ) : (
              <Link to="/auth">
                <Button variant="ghost" size="sm" className="text-primary-foreground hover:text-primary-foreground/80">
                  <User className="h-4 w-4 me-2" />
                  {t('nav.login')}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main navigation */}
      <div className="container">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center">
            <img 
              src={snaLogo} 
              alt="Sweidana News Agency" 
              className="h-12 w-auto"
            />
          </Link>

          {/* Desktop Navigation */}
          <NavigationMenu className="hidden lg:flex">
            <NavigationMenuList>
              {/* Home */}
              <NavigationMenuItem>
                <Link to="/">
                  <NavigationMenuLink className={cn(
                    "px-4 py-2 text-sm font-medium rounded-md transition-colors",
                    isActive('/') ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                  )}>
                    {t('nav.home')}
                  </NavigationMenuLink>
                </Link>
              </NavigationMenuItem>

              {/* Categories Dropdown */}
              <NavigationMenuItem>
                <NavigationMenuTrigger className="bg-transparent">
                  {t('nav.categories')}
                </NavigationMenuTrigger>
                <NavigationMenuContent>
                  <div className="grid gap-3 p-4 w-[500px] lg:w-[600px] lg:grid-cols-2">
                    {parentCategories.slice(0, 8).map(parent => {
                      const subs = getSubcategories(parent.id);
                      return (
                        <div key={parent.id} className="space-y-2">
                          <Link
                            to={`/categories/${parent.slug}`}
                            className="font-medium text-sm hover:text-primary transition-colors block"
                          >
                            {getName(parent)}
                          </Link>
                          {subs.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {subs.slice(0, 4).map(sub => (
                                <Link
                                  key={sub.id}
                                  to={`/categories/${sub.slug}`}
                                  className="text-xs text-muted-foreground hover:text-primary transition-colors px-2 py-1 rounded bg-muted/50"
                                >
                                  {getName(sub)}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div className="lg:col-span-2 pt-2 border-t">
                      <Link to="/categories" className="text-sm text-primary hover:underline">
                        {t('home.seeAll')} →
                      </Link>
                    </div>
                  </div>
                </NavigationMenuContent>
              </NavigationMenuItem>

              {/* Posts */}
              <NavigationMenuItem>
                <Link to="/posts">
                  <NavigationMenuLink className={cn(
                    "px-4 py-2 text-sm font-medium rounded-md transition-colors",
                    isActive('/posts') ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                  )}>
                    {t('cms.posts')}
                  </NavigationMenuLink>
                </Link>
              </NavigationMenuItem>

              {/* About */}
              <NavigationMenuItem>
                <Link to="/about">
                  <NavigationMenuLink className={cn(
                    "px-4 py-2 text-sm font-medium rounded-md transition-colors",
                    isActive('/about') ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                  )}>
                    {t('nav.about')}
                  </NavigationMenuLink>
                </Link>
              </NavigationMenuItem>

              {/* Contact */}
              <NavigationMenuItem>
                <Link to="/contact">
                  <NavigationMenuLink className={cn(
                    "px-4 py-2 text-sm font-medium rounded-md transition-colors",
                    isActive('/contact') ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                  )}>
                    {t('nav.contact')}
                  </NavigationMenuLink>
                </Link>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>

          {/* Search and Mobile Menu */}
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative">
              {isSearchOpen ? (
                <form onSubmit={handleSearch} className="flex items-center gap-2">
                  <Input
                    type="search"
                    placeholder={t('nav.search')}
                    className="w-48 lg:w-64"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => { setIsSearchOpen(false); setSearchQuery(''); }}
                    type="button"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </form>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsSearchOpen(true)}
                >
                  <Search className="h-4 w-4" />
                </Button>
              )}
            </div>

            {/* Mobile Menu */}
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild className="lg:hidden">
                <Button variant="ghost" size="icon">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side={isRTL ? 'right' : 'left'} className="w-80 overflow-y-auto">
                <nav className="flex flex-col gap-2 mt-8">
                  {/* Main Links */}
                  {mainNavLinks.map((link) => (
                    <Link
                      key={link.href}
                      to={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`px-4 py-3 text-sm font-medium rounded-md transition-colors ${
                        isActive(link.href)
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-muted'
                      }`}
                    >
                      {link.label}
                    </Link>
                  ))}

                  {/* Categories Section */}
                  <div className="border-t pt-4 mt-2">
                    <p className="px-4 text-xs uppercase text-muted-foreground font-medium mb-2">
                      {t('nav.categories')}
                    </p>
                    {parentCategories.map(parent => {
                      const subs = getSubcategories(parent.id);
                      const isExpanded = expandedMobile === parent.id;

                      return (
                        <div key={parent.id}>
                          <button
                            onClick={() => setExpandedMobile(isExpanded ? null : parent.id)}
                            className="w-full flex items-center justify-between px-4 py-2 text-sm hover:bg-muted rounded-md"
                          >
                            <span>{getName(parent)}</span>
                            {subs.length > 0 && (
                              <ChevronDown className={cn("h-4 w-4 transition-transform", isExpanded && "rotate-180")} />
                            )}
                          </button>
                          {isExpanded && subs.length > 0 && (
                            <div className="ms-4 border-s ps-2 space-y-1">
                              <Link
                                to={`/categories/${parent.slug}`}
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="block px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
                              >
                                {t('home.seeAll')}
                              </Link>
                              {subs.map(sub => (
                                <Link
                                  key={sub.id}
                                  to={`/categories/${sub.slug}`}
                                  onClick={() => setIsMobileMenuOpen(false)}
                                  className="block px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
                                >
                                  {getName(sub)}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
