import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider } from "@/contexts/AuthContext";
import "@/lib/i18n";

// Pages
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import { Contact } from "./pages/About";
import Categories from "./pages/Categories";
import Posts from "./pages/Posts";
import StaticPage from "./components/StaticPage";
import NotFound from "./pages/NotFound";
import PostDetail from "./pages/PostDetail";

// CMS Pages
import CMSLayout from "./pages/cms/CMSLayout";
import CMSDashboard from "./pages/cms/Dashboard";
import CMSPosts from "./pages/cms/Posts";
import PostEditor from "./pages/cms/PostEditor";
import CMSCategories from "./pages/cms/Categories";
import CMSTags from "./pages/cms/Tags";
import CMSUsers from "./pages/cms/Users";
import CMSSettings from "./pages/cms/Settings";
import CMSPages from "./pages/cms/Pages";
import CMSMedia from "./pages/cms/MediaLibrary";

// Create QueryClient outside of component to avoid recreation on re-renders
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <LanguageProvider>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<Index />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/auth/reset-password" element={<ResetPassword />} />
                <Route path="/about" element={<StaticPage slug="about" />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/categories" element={<Categories />} />
                <Route path="/categories/:slug" element={<Categories />} />
                <Route path="/posts" element={<Posts />} />
                <Route path="/post/:slug" element={<PostDetail />} />
                <Route path="/privacy" element={<StaticPage slug="privacy" />} />
                <Route path="/terms" element={<StaticPage slug="terms" />} />
                <Route path="/page/:slug" element={<StaticPage />} />

                {/* CMS Routes */}
                <Route path="/cms" element={<CMSLayout />}>
                  <Route index element={<CMSDashboard />} />
                  <Route path="posts" element={<CMSPosts />} />
                  <Route path="posts/new" element={<PostEditor />} />
                  <Route path="posts/:id" element={<PostEditor />} />
                  <Route path="categories" element={<CMSCategories />} />
                  <Route path="tags" element={<CMSTags />} />
                  <Route path="users" element={<CMSUsers />} />
                  <Route path="settings" element={<CMSSettings />} />
                  <Route path="pages" element={<CMSPages />} />
                  <Route path="media" element={<CMSMedia />} />
                </Route>

                {/* Catch-all */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </TooltipProvider>
          </AuthProvider>
        </LanguageProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
