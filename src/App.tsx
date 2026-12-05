import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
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
import ClickSparkle from "./components/ClickSparkle";
import TopupNotifier from "./components/TopupNotifier";
import KietzBadge from "./components/KietzBadge";
import PageLoader from "./components/PageLoader";
import WalkingMascot from "./components/WalkingMascot";

const queryClient = new QueryClient();

const RouteMascot = () => {
  const location = useLocation();
  return location.pathname === "/robux-auto" ? null : <WalkingMascot />;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <ClickSparkle />
        <TopupNotifier />
        <KietzBadge />
        <BrowserRouter>
          <PageLoader />
          <RouteMascot />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/nap-tien" element={<Navigate to="/nap-the" replace />} />
            <Route path="/lich-su" element={<History />} />
            <Route path="/lich-su-nap" element={<TopUpHistory />} />
            <Route path="/lich-su-mua" element={<PurchaseHistory />} />
            <Route path="/bien-dong-so-du" element={<BalanceHistory />} />
            <Route path="/dang-nhap" element={<Auth />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/don-hang/:id" element={<OrderDetail />} />
            <Route path="/san-pham/:id" element={<ProductDetail />} />
            <Route path="/danh-muc/:slug" element={<CategoryPage />} />
            <Route path="/faq" element={<FAQ />} />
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
  </QueryClientProvider>
);

export default App;
