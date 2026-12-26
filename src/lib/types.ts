export type Variant = {
  id: string;
  product_id: string;
  label: string;
  weight_grams: number;
  price_paise: number;
  stock_qty: number;
  is_active: boolean;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  image_urls: string[];
  is_active: boolean;
  display_sold_count?: number;
  variants: Variant[];
};

export type CartLine = { variant: Variant; product: Product; quantity: number };
export type OrderStatus = 'new' | 'confirmed' | 'packing' | 'dispatched' | 'delivered' | 'cancelled';
