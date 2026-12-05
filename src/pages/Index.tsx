import { useEffect, useMemo, useState } from "react";
import Header from "@/components/Header";
import ProductSection from "@/components/ProductSection";
import Footer from "@/components/Footer";
import WelcomePopup from "@/components/WelcomePopup";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Package } from "lucide-react";

type Category = { id: string; name: string; slug: string; image_url: string | null; sort_order: number };
type Product = {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string | null;
  category: string;
  image_url: string | null;
  product_type?: string;
};

const Index = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const [productResult, categoryResult] = await Promise.all([
        supabase.from("products").select("*").eq("status", "active").order("price"),
        supabase.from("categories").select("id, name, slug, image_url, sort_order").order("sort_order"),
      ]);
      setProducts((productResult.data as Product[]) || []);
      setCategories((categoryResult.data as Category[]) || []);
      setLoading(false);
    };
    fetchData();
  }, []);

  const productsByCategory = useMemo(() => {
    const grouped: Record<string, Product[]> = {};
    products.forEach((product) => {
      (grouped[product.category] ||= []).push(product);
    });
    return grouped;
  }, [products]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <WelcomePopup />
      <Header />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6">
        <section aria-label="Thông báo cửa hàng" className="rounded-lg border border-border bg-card px-5 py-4 shadow-sm">
          <p className="text-sm font-bold uppercase leading-relaxed text-foreground sm:text-base">
            Đọc <a href="/quy-dinh-nap-the" className="text-primary underline underline-offset-2">chính sách</a> trước khi mua hàng.
            <br />
            Hỗ trợ khách hàng: <a href="https://discord.gg/shopkietz" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">Discord ShopKietZ</a>
          </p>
        </section>

        <nav aria-label="Danh mục sản phẩm" className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <a
              key={category.id}
              href={`#category-${category.slug}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary sm:text-sm"
            >
              {category.image_url ? (
                <img src={category.image_url} alt="" className="h-5 w-5 shrink-0 object-contain" />
              ) : (
                <Package className="h-4 w-4 shrink-0 text-primary" />
              )}
              <span>{category.name}</span>
            </a>
          ))}
        </nav>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : categories.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">Chưa có danh mục nào.</p>
        ) : (
          <div className="space-y-6">
            {categories.map((category) => {
              const categoryProducts = productsByCategory[category.name] || [];
              if (categoryProducts.length === 0) return null;
              return (
                <section key={category.id} id={`category-${category.slug}`} className="scroll-mt-48">
                  <ProductSection
                    title={category.name}
                    imageUrl={category.image_url || undefined}
                    products={categoryProducts.map((product) => ({
                      id: product.id,
                      name: product.name,
                      price: product.price.toLocaleString("vi-VN") + "đ",
                      numericPrice: product.price,
                      stock: product.stock,
                      description: product.description || "",
                      category: product.category,
                      imageUrl: product.image_url || undefined,
                      product_type: product.product_type,
                    }))}
                  />
                </section>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Index;
