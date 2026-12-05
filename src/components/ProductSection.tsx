import { Swords } from "lucide-react";
import ProductCard from "./ProductCard";

interface Product {
  id?: string;
  name: string;
  price: string;
  numericPrice?: number;
  stock: number;
  description: string;
  category: string;
  imageUrl?: string;
  product_type?: string;
}


interface ProductSectionProps {
  title: string;
  products: Product[];
  imageUrl?: string;
}

const ProductSection = ({ title, products, imageUrl }: ProductSectionProps) => {
  return (
    <div>
      <div className="rounded-lg bg-primary px-4 py-3 flex items-center gap-3 mb-3 shadow-sm">
        {imageUrl ? (
          <div className="w-8 h-8 rounded-md bg-white/90 flex items-center justify-center overflow-hidden shrink-0">
            <img src={imageUrl} alt={title} className="w-full h-full object-contain" />
          </div>
        ) : (
          <Swords className="w-5 h-5 text-primary-foreground" />
        )}
        <h2 className="font-display text-lg font-bold text-primary-foreground tracking-wide">{title}</h2>
      </div>
      {products.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
          {products.map((product, i) => (
            <ProductCard key={product.id || i} {...product} />
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-border bg-card px-4 py-5 text-sm text-muted-foreground">Danh mục hiện chưa có sản phẩm đang bán.</p>
      )}
    </div>
  );
};

export default ProductSection;
