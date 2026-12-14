import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { StorePrefsProvider } from "@/contexts/StorePrefsContext";
import Index from "./pages/Index";
import TopUp from "./pages/TopUp";
import History from "./pages/History";
import TopUpHistory from "./pages/TopUpHistory";
import PurchaseHistory from "./pages/PurchaseHistory";
import BalanceHistory from "./pages/BalanceHistory";
import Auth from "./pages/Auth";
import Admin from "./pages/Admin";
import OrderDetail from "./pages/OrderDetail";
import ProductDetail from "./pages/ProductDetail";
import CategoryPage from "./pages/CategoryPage";
import FAQ from "./pages/FAQ";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";
import CardRegulations from "./pages/CardRegulations";
import WarrantyPolicy from "./pages/WarrantyPolicy";
import CTVDashboard from "./pages/CTVDashboard";
import ResetPassword from "./pages/ResetPassword";
import ChangePassword from "./pages/ChangePassword";
import BoostHistory from "./pages/BoostHistory";
import RobuxAuto from "./pages/RobuxAuto";
import Referral from "./pages/Referral";
import ClickSparkle from "./components/ClickSparkle";
import TopupNotifier from "./components/TopupNotifier";
import WelcomePopup from "./components/WelcomePopup";
import KietzBadge from "./components/KietzBadge";
import PageLoader from "./components/PageLoader";
import WalkingMascot from "./components/WalkingMascot";

const queryClient = new QueryClient();

type ShopTheme = "light" | "dark" | "system";

const ShopThemeController = () => {
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    let theme: ShopTheme = "light";

    const applyTheme = (nextTheme: ShopTheme) => {
      theme = nextTheme;
      const isDark = theme === "dark" || (theme === "system" && mediaQuery.matches);
      document.documentElement.classList.toggle("dark", isDark);
      document.documentElement.classList.toggle("light", !isDark);
    };

    const handleThemeChange = (event: Event) => {
      const value = (event as CustomEvent<ShopTheme>).detail;
      if (value === "light" || value === "dark" || value === "system") applyTheme(value);
    };
    const handleSystemChange = () => {
      if (theme === "system") applyTheme("system");
    };

    window.addEventListener("shop-theme-change", handleThemeChange);
    mediaQuery.addEventListener("change", handleSystemChange);
    supabase
      .from("shop_settings")
      .select("value")
      .eq("key", "shop_theme")
      .maybeSingle()
      .then(({ data }) => {
        const value = data?.value;
        applyTheme(value === "dark" || value === "system" ? value : "light");
      });

    return () => {
      window.removeEventListener("shop-theme-change", handleThemeChange);
      mediaQuery.removeEventListener("change", handleSystemChange);
    };
  }, []);

  return null;
};

const RouteMascot = () => {
  const location = useLocation();
  return location.pathname === "/robux-auto" ? null : <WalkingMascot />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <StorePrefsProvider>
      <AuthProvider>
        <TooltipProvider>
          <ShopThemeController />
          <Toaster />
          <Sonner />
          <ClickSparkle />
          <TopupNotifier />
          <KietzBadge />
          <BrowserRouter>
            <PageLoader />
            <RouteMascot />
            <WelcomePopup />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/nap-tien" element={<Navigate to="/nap-the" replace />} />
              <Route path="/lich-su" element={<History />} />
              <Route path="/lich-su-nap" element={<TopUpHistory />} />
              <Route path="/lich-su-mua" element={<PurchaseHistory />} />
              <Route path="/bien-dong-so-du" element={<BalanceHistory />} />
              <Route path="/dang-nhap" element={<Auth />} />
              <Route path="/dang-ky" element={<Auth />} />
              <Route path="/gioi-thieu" element={<Referral />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/don-hang/:id" element={<OrderDetail />} />
              <Route path="/san-pham/:id" element={<ProductDetail />} />
              <Route path="/danh-muc/:slug" element={<CategoryPage />} />
              <Route path="/faq" element={<FAQ />} />
              <Route path="/tai-khoan" element={<Profile />} />
              <Route path="/trang-ca-nhan" element={<Profile />} />
              <Route path="/quy-dinh-nap-the" element={<CardRegulations />} />
              <Route path="/chinh-sach-bao-hanh" element={<WarrantyPolicy />} />
              <Route path="/ctv" element={<CTVDashboard />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/doi-mat-khau" element={<ChangePassword />} />
              <Route path="/lich-su-cay-thue" element={<BoostHistory />} />
              <Route path="/nap-the" element={<TopUp />} />
              <Route path="/nap-ngan-hang" element={<TopUp />} />
              <Route path="/robux-auto" element={<RobuxAuto />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </AuthProvider>
    </StorePrefsProvider>
  </QueryClientProvider>
);

export default App;
