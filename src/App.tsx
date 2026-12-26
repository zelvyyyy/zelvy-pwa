import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ArrowLeft, ArrowRight, BadgeCheck, Banknote, BarChart3, Check, CheckCircle2,
  ChevronDown, ClipboardList, Copy, CreditCard, Edit3, ExternalLink, Eye,
  ImagePlus, IndianRupee, Leaf, LogIn, LogOut, Minus, Package, Plus,
  Search, Settings, ShieldCheck, ShoppingBag, ShoppingBasket, SlidersHorizontal,
  Smartphone, Truck, Upload, Wallet, X, MessageCircle, ChevronLeft, ChevronRight, Palette, TrendingUp, Sparkles, Image as ImageIcon
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import type { CartLine, Product, Variant, OrderStatus } from './lib/types';

type PaymentMethod = 'COD' | 'UPI_MANUAL';
type AdminTab = 'overview' | 'products' | 'inventory' | 'orders' | 'reports' | 'design' | 'settings';
type StoreSettings = {
  id: number; store_name: string; upi_id: string | null; upi_name: string | null;
  upi_qr_url: string | null; enable_upi: boolean; enable_cod: boolean;
  shipping_fee_paise: number; free_shipping_threshold_paise: number | null;
  support_whatsapp: string | null; owner_name: string; brand_tagline: string; home_eyebrow: string;
  home_story_title: string; home_story_text: string; home_story_image_url: string; shop_section_eyebrow: string; shop_section_title: string; shop_section_description: string; theme_primary: string; theme_accent: string;
  announcement_text: string; hero_slides: HeroSlide[];
};
type HeroSlide = { eyebrow: string; title: string; body: string; image_url: string; cta_label: string; };
type ReportOrder = { id: string; order_number: string; status: string; payment_status: string; payment_method: string; total_paise: number; created_at: string; order_items: { product_name: string; quantity: number; line_total_paise: number; product_variants?: { product_id: string; products?: { name: string; category: string } | null } | null }[] };

type OrderRecord = {
  id: string; order_number: string; customer_name: string; phone: string; email?: string | null;
  address: string; city: string; state: string; pincode: string; notes?: string | null;
  total_paise: number; shipping_paise: number; payment_method: PaymentMethod;
  payment_status: string; payment_reference?: string | null; payment_submitted_at?: string | null;
  payment_review_note?: string | null; status: OrderStatus; tracking_number?: string | null;
  created_at: string; order_items: { product_name: string; variant_label: string; quantity: number; line_total_paise: number }[];
};
type CustomerOrder = {
  order_number: string; status: string; payment_method: string; payment_status: string;
  total_paise: number; shipping_paise: number; created_at: string; tracking_number: string | null;
  payment_reference: string | null; payment_review_note: string | null;
  items: { product_name: string; variant_label: string; quantity: number; line_total_paise: number }[];
};

const fallbackImage = 'https://images.unsplash.com/photo-1599909533607-1c6f3a4b3a3f?auto=format&fit=crop&w=900&q=80';
const demo: Product[] = [
  { id: 'demo-1', name: 'Kacha Aamer Achar', slug: 'kacha-aamer-achar', description: 'A classic raw mango pickle with mustard oil and a traditional spice blend.', category: 'Mango', image_urls: [fallbackImage], is_active: true, variants: [
    { id: 'v1', product_id: 'demo-1', label: '250 g', weight_grams: 250, price_paise: 14900, stock_qty: 18, is_active: true },
    { id: 'v2', product_id: 'demo-1', label: '500 g', weight_grams: 500, price_paise: 26900, stock_qty: 12, is_active: true }
  ] },
  { id: 'demo-2', name: 'Chaltar Achar', slug: 'chaltar-achar', description: 'Sweet, tangy and nostalgic — prepared in small homemade batches.', category: 'Seasonal', image_urls: [fallbackImage], is_active: true, variants: [
    { id: 'v3', product_id: 'demo-2', label: '250 g', weight_grams: 250, price_paise: 15900, stock_qty: 15, is_active: true },
    { id: 'v4', product_id: 'demo-2', label: '500 g', weight_grams: 500, price_paise: 28900, stock_qty: 8, is_active: true }
  ] },
  { id: 'demo-3', name: 'Mixed Achar', slug: 'mixed-achar', description: 'A colourful mix of seasonal vegetables and aromatic spices.', category: 'Mixed', image_urls: [fallbackImage], is_active: true, variants: [
    { id: 'v5', product_id: 'demo-3', label: '250 g', weight_grams: 250, price_paise: 16900, stock_qty: 10, is_active: true }
  ] }
];
const defaultSlides: HeroSlide[] = [
  { eyebrow: 'SMALL-BATCH · HOMEMADE', title: 'A little jar of home.', body: 'Traditional Bengali achar, prepared with care and delivered to your doorstep.', image_url: 'https://images.unsplash.com/photo-1599909533607-1c6f3a4b3a3f?auto=format&fit=crop&w=1500&q=85', cta_label: 'Explore the collection' },
  { eyebrow: 'ROOTED IN TRADITION', title: 'Recipes worth sharing.', body: 'Familiar flavours, honest ingredients and the joy of a homemade table.', image_url: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1500&q=85', cta_label: 'Find your favourite' },
  { eyebrow: 'MADE WITH A PERSONAL TOUCH', title: 'From Sumita’s kitchen to yours.', body: 'Discover the care and tradition behind every Zelvy jar.', image_url: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1500&q=85', cta_label: 'Shop handmade achar' }
];
const initialSettings: StoreSettings = {
  id: 1, store_name: 'Zelvy', upi_id: null, upi_name: 'Zelvy', upi_qr_url: null,
  enable_upi: false, enable_cod: true, shipping_fee_paise: 0,
  free_shipping_threshold_paise: null, support_whatsapp: null, owner_name: 'Sumita Banerjee',
  brand_tagline: 'HOMEMADE ACHAR', home_eyebrow: 'A TASTE OF HOME, MADE WITH CARE',
  home_story_title: 'Good things take time, and tradition.',
  home_story_text: 'At Zelvy, every jar celebrates familiar flavours, thoughtful preparation and the joy of sharing something homemade.',
  home_story_image_url: fallbackImage, shop_section_eyebrow: 'THE ZELVY PANTRY', shop_section_title: 'Find your favourite.', shop_section_description: 'Small-batch achar made with familiar flavours and a whole lot of care.',
  theme_primary: '#7b3023', theme_accent: '#d69b50', announcement_text: 'Homemade with care · Delivering across India', hero_slides: defaultSlides
};
const money = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format((paise || 0) / 100);
const prettyDate = (value: string) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
const statusLabel = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());

export default function App() {
  const [products, setProducts] = useState<Product[]>(demo);
  const [cart, setCart] = useState<CartLine[]>(() => {
    try { return JSON.parse(localStorage.getItem('zelvy-cart') || '[]') as CartLine[]; } catch { return []; }
  });
  const [view, setView] = useState<'store' | 'cart' | 'checkout' | 'payment' | 'track' | 'admin'>('store');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [selected, setSelected] = useState<Product | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [notice, setNotice] = useState('');
  const [admin, setAdmin] = useState(false);
  const [sessionEmail, setSessionEmail] = useState('');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reportOrders, setReportOrders] = useState<ReportOrder[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(initialSettings);
  const [activeSlide, setActiveSlide] = useState(0);
  const [designForm, setDesignForm] = useState({ owner_name: 'Sumita Banerjee', brand_tagline: 'HOMEMADE ACHAR', home_eyebrow: 'A TASTE OF HOME, MADE WITH CARE', home_story_title: 'Good things take time, and tradition.', home_story_text: 'At Zelvy, every jar celebrates familiar flavours, thoughtful preparation and the joy of sharing something homemade.', home_story_image_url: fallbackImage, shop_section_eyebrow: 'THE ZELVY PANTRY', shop_section_title: 'Find your favourite.', shop_section_description: 'Small-batch achar made with familiar flavours and a whole lot of care.', theme_primary: '#7b3023', theme_accent: '#d69b50', announcement_text: 'Homemade with care · Delivering across India', hero_slides: defaultSlides });
  const [loading, setLoading] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<{ order_number: string; total_paise: number; payment_method: PaymentMethod } | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [lookup, setLookup] = useState({ order_number: '', phone: '' });
  const [customerOrder, setCustomerOrder] = useState<CustomerOrder | null>(null);
  const [orderFilter, setOrderFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({ name: '', description: '', category: 'Mango', price: '149', weight: '250', stock: '10', sold: '0' });
  const [newVariant, setNewVariant] = useState({ product_id: '', weight: '500', price: '', stock: '0' });
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [settingsForm, setSettingsForm] = useState({ upi_id: '', upi_name: 'Zelvy', upi_qr_url: '', enable_upi: false, enable_cod: true, shipping_fee: '0', free_shipping_threshold: '', support_whatsapp: '' });
  const [upload, setUpload] = useState<File | null>(null);
  const [login, setLogin] = useState({ email: '', password: '' });

  useEffect(() => { localStorage.setItem('zelvy-cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => {
    if (!supabase) return;
    void loadProducts(); void loadSettings();
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      const allowed = user?.app_metadata?.role === 'admin';
      setAdmin(Boolean(allowed)); setSessionEmail(allowed ? (user?.email ?? '') : '');
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      const allowed = user?.app_metadata?.role === 'admin';
      setAdmin(Boolean(allowed)); setSessionEmail(allowed ? (user?.email ?? '') : '');
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { if (admin && view === 'admin') { void loadOrders(); void loadProducts(true); void loadSettings(); } }, [admin, view]);
  useEffect(() => { if (admin && view === 'admin' && adminTab === 'reports') void loadReports(); }, [admin, view, adminTab]);
  useEffect(() => { if (view !== 'store' || settings.hero_slides.length < 2) return; const timer = window.setInterval(() => setActiveSlide(i => (i + 1) % settings.hero_slides.length), 6500); return () => window.clearInterval(timer); }, [view, settings.hero_slides.length]);
  useEffect(() => { document.documentElement.style.setProperty('--brand-primary', settings.theme_primary || '#7b3023'); document.documentElement.style.setProperty('--brand-accent', settings.theme_accent || '#d69b50'); }, [settings.theme_primary, settings.theme_accent]);

  async function loadProducts(includeInactive = false) {
    if (!supabase) return;
    const query = supabase.from('products').select('id,name,slug,description,category,image_urls,is_active,display_sold_count,product_variants(id,product_id,label,weight_grams,price_paise,stock_qty,is_active)');
    const filteredQuery = includeInactive ? query : query.eq('is_active', true);
    const { data, error } = await filteredQuery.order('created_at', { ascending: false });
    if (error) { setNotice(error.message); return; }
    if (data) setProducts(data.map((p: any) => ({ ...p, variants: (p.product_variants ?? []).filter((v: Variant) => includeInactive || v.is_active) })));
  }
  async function loadSettings() {
    if (!supabase) return;
    const { data, error } = await supabase.from('store_settings').select('*').eq('id', 1).maybeSingle();
    if (error) { if (!error.message.toLowerCase().includes('store_settings')) setNotice(error.message); return; }
    if (data) {
      const next = data as StoreSettings; setSettings(next);
      setSettingsForm({ upi_id: next.upi_id ?? '', upi_name: next.upi_name ?? 'Zelvy', upi_qr_url: next.upi_qr_url ?? '', enable_upi: next.enable_upi, enable_cod: next.enable_cod, shipping_fee: String((next.shipping_fee_paise ?? 0) / 100), free_shipping_threshold: next.free_shipping_threshold_paise ? String(next.free_shipping_threshold_paise / 100) : '', support_whatsapp: next.support_whatsapp ?? '' });
      setDesignForm({ owner_name: next.owner_name || 'Sumita Banerjee', brand_tagline: next.brand_tagline || 'HOMEMADE ACHAR', home_eyebrow: next.home_eyebrow || 'A TASTE OF HOME, MADE WITH CARE', home_story_title: next.home_story_title || 'Good things take time, and tradition.', home_story_text: next.home_story_text || initialSettings.home_story_text, home_story_image_url: next.home_story_image_url || fallbackImage, shop_section_eyebrow: next.shop_section_eyebrow || 'THE ZELVY PANTRY', shop_section_title: next.shop_section_title || 'Find your favourite.', shop_section_description: next.shop_section_description || 'Small-batch achar made with familiar flavours and a whole lot of care.', theme_primary: next.theme_primary || '#7b3023', theme_accent: next.theme_accent || '#d69b50', announcement_text: next.announcement_text || initialSettings.announcement_text, hero_slides: Array.isArray(next.hero_slides) && next.hero_slides.length ? next.hero_slides : defaultSlides });
      setActiveSlide(0);
    }
  }
  const categories = ['All', ...Array.from(new Set(products.filter(p => p.is_active).map(p => p.category)))];
  const filtered = useMemo(() => products.filter(p => p.is_active && (category === 'All' || p.category === category) && `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(query.toLowerCase())), [products, category, query]);
  const subtotal = cart.reduce((sum, line) => sum + line.variant.price_paise * line.quantity, 0);
  const shipping = settings.free_shipping_threshold_paise && subtotal >= settings.free_shipping_threshold_paise ? 0 : settings.shipping_fee_paise;
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const categoriesForAdmin = Array.from(new Set(products.map(p => p.category)));

  function add(product: Product, itemVariant: Variant) {
    setCart(old => {
      const found = old.find(line => line.variant.id === itemVariant.id);
      if (found) return old.map(line => line.variant.id === itemVariant.id ? { ...line, quantity: Math.min(line.quantity + 1, itemVariant.stock_qty) } : line);
      return [...old, { product, variant: itemVariant, quantity: 1 }];
    });
    setNotice('Added to your bag'); setSelected(null);
  }
  function changeQuantity(id: string, delta: number) {
    setCart(old => old.map(line => line.variant.id === id ? { ...line, quantity: Math.min(line.variant.stock_qty, Math.max(0, line.quantity + delta)) } : line).filter(line => line.quantity > 0));
  }
  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!cart.length || !supabase) { setNotice('Connect the Zelvy Supabase project before accepting real orders.'); return; }
    const form = event.currentTarget;
    const method = new FormData(form).get('payment_method') as PaymentMethod;
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('place_store_order', {
        p_customer_name: (new FormData(form).get('customer_name') as string).trim(),
        p_phone: (new FormData(form).get('phone') as string).trim(),
        p_email: (new FormData(form).get('email') as string)?.trim() || null,
        p_address: (new FormData(form).get('address') as string).trim(),
        p_city: (new FormData(form).get('city') as string).trim(),
        p_state: (new FormData(form).get('state') as string).trim(),
        p_pincode: (new FormData(form).get('pincode') as string).trim(),
        p_notes: (new FormData(form).get('notes') as string)?.trim() || null,
        p_items: cart.map(line => ({ variant_id: line.variant.id, quantity: line.quantity })),
        p_payment_method: method
      });
      if (error) throw error;
      setCheckoutResult({ order_number: data.order_number, total_paise: data.total_paise, payment_method: method });
      setLookup(old => ({ ...old, order_number: data.order_number, phone: (new FormData(form).get('phone') as string).trim() }));
      setCart([]); setView(method === 'UPI_MANUAL' ? 'payment' : 'track');
      if (method === 'COD') {
        const { data: orderData } = await supabase.rpc('lookup_zelvy_order', { p_order_number: data.order_number, p_phone: (new FormData(form).get('phone') as string).trim() });
        if (orderData) setCustomerOrder(orderData as CustomerOrder);
      }
      setNotice(`Order ${data.order_number} created successfully.`);
    } catch (error: any) { setNotice(error?.message ?? 'Could not place your order. Please try again.'); }
    finally { setLoading(false); }
  }
  async function submitPaymentReference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase || !checkoutResult) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('submit_zelvy_payment', { p_order_number: checkoutResult.order_number, p_phone: lookup.phone, p_payment_reference: paymentRef.trim() });
      if (error) throw error;
      setCustomerOrder(data as CustomerOrder); setView('track'); setNotice('Payment details submitted. Zelvy will verify the payment before marking it paid.');
    } catch (error: any) { setNotice(error?.message ?? 'Could not submit payment details.'); }
    finally { setLoading(false); }
  }
  async function findCustomerOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) { setNotice('Connect Supabase to look up live orders.'); return; }
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('lookup_zelvy_order', { p_order_number: lookup.order_number.trim(), p_phone: lookup.phone.trim() });
      if (error) throw error;
      const found = data as CustomerOrder; setCustomerOrder(found);
      if (found.payment_method === 'UPI_MANUAL') setCheckoutResult({ order_number: found.order_number, total_paise: found.total_paise, payment_method: 'UPI_MANUAL' });
      setNotice('Order details loaded.');
    } catch (error: any) { setCustomerOrder(null); setNotice(error?.message ?? 'Order not found. Check your order number and phone.'); }
    finally { setLoading(false); }
  }
  async function adminLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) { setNotice('Add your Supabase URL and publishable key first.'); return; }
    setLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword(login);
    if (error) setNotice(error.message);
    else if (data.user?.app_metadata?.role !== 'admin') { await supabase.auth.signOut(); setNotice('This account does not have Zelvy administrator permission.'); }
    else { setAdmin(true); setSessionEmail(data.user.email ?? ''); setNotice('Welcome to Zelvy control room.'); }
    setLoading(false);
  }
  async function signOut() { await supabase?.auth.signOut(); setAdmin(false); setView('store'); }
  async function uploadImage(file: File, folder = 'products') {
    if (!supabase) throw new Error('Supabase is not connected.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Please use a JPG, PNG or WebP image.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Image must be smaller than 5 MB.');
    const path = `${folder}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, '-')}`;
    const { error } = await supabase.storage.from('product-images').upload(path, file, { upsert: false, contentType: file.type });
    if (error) throw error;
    return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  }
  function startEditProduct(product: Product) {
    setEditingProduct(product);
    const v = product.variants[0];
    setProductForm({ name: product.name, description: product.description, category: product.category, price: v ? String(v.price_paise / 100) : '149', weight: v ? String(v.weight_grams) : '250', stock: v ? String(v.stock_qty) : '0', sold: String((product as any).display_sold_count ?? 0) });
    setUpload(null); setAdminTab('products'); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function clearProductForm() {
    setEditingProduct(null); setProductForm({ name: '', description: '', category: 'Mango', price: '149', weight: '250', stock: '10', sold: '0' }); setUpload(null);
  }
  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase || !admin) return;
    setLoading(true);
    try {
      let imageUrls = editingProduct?.image_urls ?? [];
      if (upload) imageUrls = [await uploadImage(upload)];
      const slug = productForm.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `zelvy-${Date.now()}`;
      if (editingProduct) {
        const { error } = await supabase.from('products').update({ name: productForm.name.trim(), slug, description: productForm.description.trim(), category: productForm.category.trim(), image_urls: imageUrls, display_sold_count: Math.max(0, Math.floor(Number(productForm.sold) || 0)) }).eq('id', editingProduct.id);
        if (error) throw error;
        const current = editingProduct.variants[0];
        if (current) {
          const { error: variantError } = await supabase.from('product_variants').update({ label: `${productForm.weight} g`, weight_grams: Number(productForm.weight), price_paise: Math.round(Number(productForm.price) * 100), stock_qty: Number(productForm.stock) }).eq('id', current.id);
          if (variantError) throw variantError;
        }
      } else {
        const { data: product, error } = await supabase.from('products').insert({ name: productForm.name.trim(), slug, description: productForm.description.trim(), category: productForm.category.trim(), image_urls: imageUrls, display_sold_count: Math.max(0, Math.floor(Number(productForm.sold) || 0)), is_active: true }).select().single();
        if (error) throw error;
        const { error: variantError } = await supabase.from('product_variants').insert({ product_id: product.id, label: `${productForm.weight} g`, weight_grams: Number(productForm.weight), price_paise: Math.round(Number(productForm.price) * 100), stock_qty: Number(productForm.stock), is_active: true });
        if (variantError) throw variantError;
      }
      clearProductForm(); await loadProducts(true); setNotice(editingProduct ? 'Product updated.' : 'Product added to Zelvy.');
    } catch (error: any) { setNotice(error?.message ?? 'Unable to save product.'); }
    finally { setLoading(false); }
  }
  async function toggleProduct(product: Product) {
    if (!supabase) return;
    const { error } = await supabase.from('products').update({ is_active: !product.is_active }).eq('id', product.id);
    if (error) setNotice(error.message); else { await loadProducts(true); setNotice(product.is_active ? 'Product hidden from the shop.' : 'Product is live again.'); }
  }
  async function addVariant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    const form = event.currentTarget; const data = new FormData(form);
    setLoading(true);
    const { error } = await supabase.from('product_variants').insert({ product_id: data.get('product_id'), label: `${data.get('weight')} g`, weight_grams: Number(data.get('weight')), price_paise: Math.round(Number(data.get('price')) * 100), stock_qty: Number(data.get('stock')), is_active: true });
    if (error) setNotice(error.message); else { await loadProducts(true); form.reset(); setNotice('New jar size added.'); }
    setLoading(false);
  }
  async function saveStock(id: string, currentPricePaise: number) {
    if (!supabase) return;
    const value = Number(stockDrafts[id]);
    const price = Number(priceDrafts[id] ?? String(currentPricePaise / 100));
    if (!Number.isInteger(value) || value < 0) { setNotice('Enter a valid stock quantity.'); return; }
    if (!Number.isFinite(price) || price <= 0) { setNotice('Enter a valid selling price.'); return; }
    const { error } = await supabase.from('product_variants').update({ stock_qty: value, price_paise: Math.round(price * 100) }).eq('id', id);
    if (error) setNotice(error.message); else { await loadProducts(true); setNotice('Price and inventory updated.'); }
  }
  async function loadOrders() {
    if (!supabase) return;
    const { data, error } = await supabase.from('orders').select('id,order_number,customer_name,phone,email,address,city,state,pincode,notes,total_paise,shipping_paise,payment_method,payment_status,payment_reference,payment_submitted_at,payment_review_note,status,tracking_number,created_at,order_items(product_name,variant_label,quantity,line_total_paise)').order('created_at', { ascending: false }).limit(250);
    if (error) setNotice(error.message); else if (data) setOrders(data as unknown as OrderRecord[]);
  }
  async function reviewPayment(orderId: string, decision: 'paid' | 'rejected') {
    if (!supabase) return;
    const note = decision === 'rejected' ? window.prompt('Tell the customer why the payment could not be verified (optional):') ?? '' : window.prompt('Verification note (optional):') ?? '';
    if (decision === 'rejected' && !note && !window.confirm('Reject this payment without a note?')) return;
    const { error } = await supabase.rpc('admin_review_zelvy_payment', { p_order_id: orderId, p_decision: decision, p_note: note });
    if (error) setNotice(error.message); else { await loadOrders(); setNotice(decision === 'paid' ? 'Payment verified and marked PAID.' : 'Payment marked as rejected.'); }
  }
  async function updateOrderStatus(id: string, status: OrderStatus) {
    if (!supabase) return;
    const { error } = await supabase.rpc('admin_update_zelvy_order_status', { p_order_id: id, p_status: status });
    if (error) setNotice(error.message); else { await loadOrders(); setNotice('Order status updated.'); }
  }
  async function updateSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase) return;
    if (settingsForm.enable_upi && !settingsForm.upi_id.trim()) { setNotice('Enter your UPI ID before enabling UPI payments.'); return; }
    if (settingsForm.enable_upi && !/^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$/.test(settingsForm.upi_id.trim())) { setNotice('Enter a valid UPI ID, such as shopname@bank.'); return; }
    setLoading(true);
    try {
      const payload = {
        id: 1, upi_id: settingsForm.upi_id.trim() || null, upi_name: settingsForm.upi_name.trim() || 'Zelvy',
        upi_qr_url: settingsForm.upi_qr_url.trim() || null, enable_upi: settingsForm.enable_upi,
        enable_cod: settingsForm.enable_cod, shipping_fee_paise: Math.round(Number(settingsForm.shipping_fee) * 100),
        free_shipping_threshold_paise: settingsForm.free_shipping_threshold ? Math.round(Number(settingsForm.free_shipping_threshold) * 100) : null,
        support_whatsapp: settingsForm.support_whatsapp.trim() || null
      };
      const { error } = await supabase.from('store_settings').update(payload).eq('id', 1);
      if (error) throw error;
      await loadSettings(); setNotice('Store settings saved.');
    } catch (error: any) { setNotice(error?.message ?? 'Could not save settings.'); }
    finally { setLoading(false); }
  }
  async function uploadQr(file: File) {
    setLoading(true);
    try { const url = await uploadImage(file, 'payment-qr'); setSettingsForm(s => ({ ...s, upi_qr_url: url })); setNotice('UPI QR image uploaded. Save settings to publish it.'); }
    catch (error: any) { setNotice(error?.message ?? 'QR upload failed.'); }
    finally { setLoading(false); }
  }
  async function loadReports() {
    if (!supabase) return;
    setLoading(true);
    try {
      const all: ReportOrder[] = [];
      let start = 0; const pageSize = 1000;
      while (true) {
        const { data, error } = await supabase.from('orders').select('id,order_number,status,payment_status,payment_method,total_paise,created_at,order_items(product_name,quantity,line_total_paise,variant_id,product_variants(product_id,products(name,category)))').order('created_at', { ascending: false }).range(start, start + pageSize - 1);
        if (error) throw error;
        const rows = (data ?? []) as unknown as ReportOrder[];
        all.push(...rows);
        if (rows.length < pageSize || all.length >= 10000) break;
        start += pageSize;
      }
      setReportOrders(all);
    } catch (error: any) { setNotice(error?.message ?? 'Unable to load sales report.'); }
    finally { setLoading(false); }
  }
  async function uploadHeroImage(index: number, file: File) {
    setLoading(true);
    try {
      const url = await uploadImage(file, 'banners');
      setDesignForm(old => ({ ...old, hero_slides: old.hero_slides.map((slide, i) => i === index ? { ...slide, image_url: url } : slide) }));
      setNotice(`Banner ${index + 1} image uploaded. Save design to publish.`);
    } catch (error: any) { setNotice(error?.message ?? 'Banner upload failed.'); }
    finally { setLoading(false); }
  }
  async function uploadStoryImage(file: File) {
    setLoading(true);
    try { const url = await uploadImage(file, 'banners'); setDesignForm(old => ({ ...old, home_story_image_url: url })); setNotice('Homepage story image uploaded. Save design to publish.'); }
    catch (error: any) { setNotice(error?.message ?? 'Story image upload failed.'); }
    finally { setLoading(false); }
  }
  async function saveDesign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!supabase || !admin) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('store_settings').update({ owner_name: designForm.owner_name.trim() || 'Sumita Banerjee', brand_tagline: designForm.brand_tagline.trim(), home_eyebrow: designForm.home_eyebrow.trim(), home_story_title: designForm.home_story_title.trim(), home_story_text: designForm.home_story_text.trim(), home_story_image_url: designForm.home_story_image_url, shop_section_eyebrow: designForm.shop_section_eyebrow.trim(), shop_section_title: designForm.shop_section_title.trim(), shop_section_description: designForm.shop_section_description.trim(), theme_primary: designForm.theme_primary, theme_accent: designForm.theme_accent, announcement_text: designForm.announcement_text.trim(), hero_slides: designForm.hero_slides }).eq('id', 1);
      if (error) throw error;
      await loadSettings(); setNotice('Your storefront design has been published.');
    } catch (error: any) { setNotice(error?.message ?? 'Could not save the storefront design.'); }
    finally { setLoading(false); }
  }
  const reportMetrics = useMemo(() => {
    const nonCancelled = reportOrders.filter(o => o.status !== 'cancelled');
    const verified = nonCancelled.filter(o => ['paid', 'collected'].includes(o.payment_status));
    const delivered = reportOrders.filter(o => o.status === 'delivered' && ['paid', 'collected'].includes(o.payment_status));
    const units = delivered.reduce((sum, o) => sum + (o.order_items ?? []).reduce((n, item) => n + item.quantity, 0), 0);
    const revenue = verified.reduce((sum, o) => sum + Number(o.total_paise || 0), 0);
    const categoryMap = new Map<string, number>(); const productMap = new Map<string, number>();
    delivered.forEach(order => (order.order_items ?? []).forEach(item => {
      const productInfo = item.product_variants?.products;
      const categoryName = productInfo?.category || 'Other';
      const productName = productInfo?.name || item.product_name;
      categoryMap.set(categoryName, (categoryMap.get(categoryName) || 0) + item.quantity);
      productMap.set(productName, (productMap.get(productName) || 0) + item.quantity);
    }));
    const monthMap = new Map<string, number>();
    verified.forEach(order => { const key = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(new Date(order.created_at)); monthMap.set(key, (monthMap.get(key) || 0) + Number(order.total_paise || 0)); });
    return { totalOrders: reportOrders.length, deliveredOrders: delivered.length, cancelledOrders: reportOrders.filter(o => o.status === 'cancelled').length, pendingPayments: reportOrders.filter(o => ['pending','submitted','rejected'].includes(o.payment_status)).length, verifiedRevenue: revenue, deliveredUnits: units, categories: [...categoryMap.entries()].sort((a,b) => b[1]-a[1]), products: [...productMap.entries()].sort((a,b) => b[1]-a[1]).slice(0,8), months: [...monthMap.entries()].slice(0,8) };
  }, [reportOrders]);
  function exportReportCsv() {
    const headers = ['Order number','Created at','Order status','Payment status','Payment method','Total INR','Product','Category','Quantity','Line total INR'];
    const rows: string[][] = [];
    reportOrders.forEach(order => (order.order_items ?? []).forEach(item => rows.push([order.order_number, order.created_at, order.status, order.payment_status, order.payment_method, (order.total_paise / 100).toFixed(2), item.product_variants?.products?.name || item.product_name, item.product_variants?.products?.category || 'Other', String(item.quantity), (item.line_total_paise / 100).toFixed(2)])));
    const csv = [headers, ...rows].map(row => row.map(value => `"${String(value ?? '').replaceAll('\"','\"\"')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `zelvy-sales-report-${new Date().toISOString().slice(0,10)}.csv`; anchor.click(); URL.revokeObjectURL(url);
  }
  const orderStats = {
    total: orders.length,
    newOrders: orders.filter(o => ['new', 'confirmed'].includes(o.status)).length,
    paymentReview: orders.filter(o => o.payment_status === 'submitted').length,
    gross: orders.filter(o => o.payment_status === 'paid' || o.payment_status === 'collected').reduce((sum, o) => sum + o.total_paise, 0)
  };
  const visibleOrders = orders.filter(order => {
    const matchFilter = orderFilter === 'all' || (orderFilter === 'payment-review' ? order.payment_status === 'submitted' : order.status === orderFilter || order.payment_status === orderFilter);
    const haystack = `${order.order_number} ${order.customer_name} ${order.phone}`.toLowerCase();
    return matchFilter && haystack.includes(orderSearch.toLowerCase());
  });

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={() => setView('store')}><span className="brand-mark">Z</span><span>ZELVY<small>{settings.brand_tagline || 'HOMEMADE ACHAR'}</small></span></button>
      <nav>
        <button onClick={() => setView('store')}>Shop</button>
        <button onClick={() => setView('track')}>Track order</button>
        <button onClick={() => setView('cart')} className="bag-link"><ShoppingBag size={18}/> Bag <b>{count}</b></button>
        <button className="admin-link" onClick={() => setView('admin')}>Admin</button>
      </nav>
    </header>
    {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss"><X size={16}/></button></div>}

    {view === 'store' && <>
      <div className="announcement-bar"><Sparkles size={14}/>{settings.announcement_text || 'Homemade with care · Delivering across India'}<Sparkles size={14}/></div>
      <section className="hero hero-carousel" aria-label="Zelvy featured stories">
        {(settings.hero_slides?.length ? settings.hero_slides : defaultSlides).map((slide, index) => <article className={`hero-slide ${index === activeSlide ? 'is-active' : ''}`} key={`${index}-${slide.title}`} style={{ backgroundImage: `linear-gradient(90deg, rgba(31,23,17,.78) 0%, rgba(31,23,17,.48) 48%, rgba(31,23,17,.12) 100%), url("${slide.image_url || fallbackImage}")` }} aria-hidden={index !== activeSlide}>
          <div className="hero-copy"><span className="eyebrow hero-eyebrow"><Leaf size={14}/>{slide.eyebrow || settings.home_eyebrow}</span><h1>{slide.title}</h1><p>{slide.body}</p><button className="hero-cta" onClick={() => document.getElementById('shop')?.scrollIntoView({ behavior: 'smooth' })}>{slide.cta_label || 'Explore the collection'} <ArrowRight size={17}/></button><div className="hero-owner"><span className="owner-seal">Z</span><span><small>MADE WITH LOVE BY</small><strong>{settings.owner_name || 'Sumita Banerjee'}</strong><small>FOUNDER & OWNER · ZELVY</small></span></div></div>
        </article>)}
        <button className="carousel-arrow prev" aria-label="Previous banner" onClick={() => setActiveSlide(i => (i - 1 + (settings.hero_slides?.length || 1)) % (settings.hero_slides?.length || 1))}><ChevronLeft/></button>
        <button className="carousel-arrow next" aria-label="Next banner" onClick={() => setActiveSlide(i => (i + 1) % (settings.hero_slides?.length || 1))}><ChevronRight/></button>
        <div className="carousel-dots">{(settings.hero_slides?.length ? settings.hero_slides : defaultSlides).map((slide, i) => <button key={i} aria-label={`Show banner ${i+1}`} className={activeSlide === i ? 'active' : ''} onClick={() => setActiveSlide(i)} />)}</div>
        <div className="hero-side-note">PRESERVING FLAVOURS · ONE JAR AT A TIME</div>
      </section>
      <section className="trust-strip"><span>AUTHENTIC RECIPES</span><i/><span>CAREFULLY PACKED</span><i/><span>DELIVERY ACROSS INDIA</span><i/><span>{settings.enable_upi && settings.enable_cod ? 'COD + UPI' : settings.enable_upi ? 'UPI PAYMENTS' : settings.enable_cod ? 'CASH ON DELIVERY' : 'CONTACT THE STORE'}</span></section>
      <main id="shop" className="shop-section"><div className="section-heading"><div><span className="eyebrow">{settings.shop_section_eyebrow || 'THE ZELVY PANTRY'}</span><h2>{settings.shop_section_title || 'Find your favourite.'}</h2><p className="shop-subtitle">{settings.shop_section_description || 'Small-batch achar made with familiar flavours and a whole lot of care.'}</p></div><label className="search"><Search size={17}/><input placeholder="Search achar..." value={query} onChange={e => setQuery(e.target.value)}/></label></div>
        <div className="filters"><SlidersHorizontal size={16}/>{categories.map(c => { const sold = c === 'All' ? products.filter(p => p.is_active).reduce((n,p) => n + Number((p as any).display_sold_count ?? 0), 0) : products.filter(p => p.is_active && p.category === c).reduce((n,p) => n + Number((p as any).display_sold_count ?? 0), 0); return <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}<small className="filter-sold">{sold} sold</small></button>; })}</div>
        <div className="product-grid">{filtered.map(p => <article className="product-card" key={p.id}><button className="product-image" onClick={() => { setSelected(p); setSelectedVariant(p.variants.find(v => v.is_active && v.stock_qty > 0) ?? p.variants[0] ?? null); }}><img src={p.image_urls?.[0] || fallbackImage} alt={p.name}/><span className="image-tag">{p.category}</span></button><div className="product-info"><div className="product-title-row"><h3>{p.name}</h3><span className="sold-badge"><TrendingUp size={12}/>{Number((p as any).display_sold_count ?? 0).toLocaleString('en-IN')} sold</span></div><p>{p.description}</p><div className="product-bottom"><strong>{p.variants.length ? `From ${money(Math.min(...p.variants.map(v => v.price_paise)))}` : 'Price on request'}</strong><button className="add-btn" onClick={() => { setSelected(p); setSelectedVariant(p.variants.find(v => v.is_active && v.stock_qty > 0) ?? null); }}>Choose size <Plus size={15}/></button></div></div></article>)}</div>
        {!filtered.length && <p className="empty">No achar found. Try another search.</p>}
      </main>
      <section className="story"><div className="story-image"><img src={settings.home_story_image_url || fallbackImage} alt="Homemade pickle ingredients"/><span className="story-photo-label">SMALL BATCHES · BIG MEMORIES</span></div><div><span className="eyebrow">{settings.home_eyebrow || 'A HOMEMADE PROMISE'}</span><h2>{settings.home_story_title || 'Good things take time, and tradition.'}</h2><p>{settings.home_story_text || initialSettings.home_story_text}</p><div className="story-owner"><strong>{settings.owner_name || 'Sumita Banerjee'}</strong><span>Owner, Zelvy</span></div><button className="text-btn" onClick={() => setView('cart')}>Shop the collection <ArrowRight size={16}/></button></div></section>
    </>}

    {view === 'cart' && <main className="inner-page"><button className="back" onClick={() => setView('store')}><ArrowLeft size={17}/> Continue shopping</button><span className="eyebrow">YOUR SELECTION</span><h1>Your bag</h1>
      {!cart.length ? <div className="empty-card"><ShoppingBasket size={34}/><h3>Your bag is waiting.</h3><p>Add a jar of your favourite achar to get started.</p><button className="primary" onClick={() => setView('store')}>Browse achar</button></div> : <div className="checkout-layout"><div className="cart-list">{cart.map(line => <div className="cart-row" key={line.variant.id}><img src={line.product.image_urls?.[0] || fallbackImage} alt=""/><div className="cart-desc"><b>{line.product.name}</b><span>{line.variant.label} · {money(line.variant.price_paise)}</span><div className="stepper"><button onClick={() => changeQuantity(line.variant.id, -1)}><Minus size={14}/></button><b>{line.quantity}</b><button onClick={() => changeQuantity(line.variant.id, 1)} disabled={line.quantity >= line.variant.stock_qty}><Plus size={14}/></button></div></div><strong>{money(line.variant.price_paise * line.quantity)}</strong></div>)}</div><aside className="summary"><h3>Order summary</h3><div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Shipping</span><b>{shipping ? money(shipping) : 'Free'}</b></div><div className="summary-total"><span>Total</span><strong>{money(subtotal + shipping)}</strong></div><button className="primary full" onClick={() => setView('checkout')}>Continue to checkout <ArrowRight size={17}/></button><small>Choose UPI or Cash on Delivery at checkout.</small></aside></div>}
    </main>}

    {view === 'checkout' && <main className="inner-page"><button className="back" onClick={() => setView('cart')}><ArrowLeft size={17}/> Back to bag</button><span className="eyebrow">DELIVERY DETAILS</span><h1>Checkout</h1><div className="checkout-layout"><form className="form-card" onSubmit={placeOrder}><h3>Where should we send it?</h3><div className="form-grid"><label>Full name<input name="customer_name" required minLength={2} autoComplete="name"/></label><label>Mobile number<input name="phone" required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit mobile" autoComplete="tel"/></label><label>Email (optional)<input name="email" type="email" autoComplete="email"/></label><label>PIN code<input name="pincode" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="postal-code"/></label><label className="wide">Full address<textarea name="address" required minLength={8} rows={3} autoComplete="street-address"/></label><label>City<input name="city" required autoComplete="address-level2"/></label><label>State<input name="state" required autoComplete="address-level1"/></label><label className="wide">Delivery instructions (optional)<textarea name="notes" rows={2}/></label></div>
        <h3>Choose payment method</h3>
        <div className="payment-choice">
          {settings.enable_upi && <label className="payment-option"><input type="radio" name="payment_method" value="UPI_MANUAL" required/> <span><Wallet size={20}/><b>Pay by UPI</b><small>Pay using any UPI app. We verify your UTR before confirming payment.</small></span></label>}
          {settings.enable_cod && <label className="payment-option"><input type="radio" name="payment_method" value="COD" required defaultChecked={!settings.enable_upi}/> <span><Banknote size={20}/><b>Cash on Delivery</b><small>Pay cash when the parcel is delivered.</small></span></label>}
          {!settings.enable_upi && !settings.enable_cod && <p className="empty">Checkout is temporarily unavailable. Please contact the store.</p>}
        </div>
        <button className="primary full" disabled={loading || (!settings.enable_upi && !settings.enable_cod)}>{loading ? 'Creating order…' : `Place order · ${money(subtotal + shipping)}`}</button><p className="fine-print">Your order is reserved only after the server confirms stock availability.</p>
      </form><aside className="summary"><h3>Your order</h3>{cart.map(line => <div key={line.variant.id}><span>{line.product.name} · {line.variant.label} × {line.quantity}</span><b>{money(line.variant.price_paise * line.quantity)}</b></div>)}<div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Shipping</span><b>{shipping ? money(shipping) : 'Free'}</b></div><div className="summary-total"><span>Total</span><strong>{money(subtotal + shipping)}</strong></div></aside></div></main>}

    {view === 'payment' && checkoutResult && <main className="inner-page"><span className="eyebrow">UPI PAYMENT</span><h1>Pay for your order</h1><section className="payment-panel"><div className="payment-order-top"><span>Order number</span><strong>{checkoutResult.order_number}</strong></div><div className="payment-total"><small>Amount to pay</small><strong>{money(checkoutResult.total_paise)}</strong></div><p>Pay using your UPI app. After you complete the transfer, return here and submit your UPI transaction reference (UTR). Your order stays <b>awaiting verification</b> until Zelvy checks the payment in its bank/UPI account.</p>
        {settings.upi_qr_url && <img className="upi-qr" src={settings.upi_qr_url} alt="Zelvy UPI QR code"/>}
        <div className="upi-detail"><span>UPI ID</span><b>{settings.upi_id || 'Not configured yet'}</b>{settings.upi_id && <button className="outline-btn" type="button" onClick={() => { void navigator.clipboard?.writeText(settings.upi_id!); setNotice('UPI ID copied.'); }}><Copy size={15}/> Copy</button>}</div>
        {settings.upi_id && <a className="primary upi-link" href={`upi://pay?pa=${encodeURIComponent(settings.upi_id)}&pn=${encodeURIComponent(settings.upi_name || 'Zelvy')}&am=${(checkoutResult.total_paise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Zelvy ${checkoutResult.order_number}`)}`}><Smartphone size={17}/> Open UPI app <ExternalLink size={15}/></a>}
        <form className="form-card payment-submit" onSubmit={submitPaymentReference}><h3>Already paid? Submit payment details</h3><label>UPI transaction reference / UTR<input required minLength={6} maxLength={64} pattern="[A-Za-z0-9-]{6,64}" value={paymentRef} onChange={e => setPaymentRef(e.target.value)} placeholder="Enter UTR / transaction ID"/></label><p className="fine-print">Do not enter your UPI PIN or share OTP. Zelvy will independently verify the reference before marking the order paid.</p><button className="primary full" disabled={loading}>{loading ? 'Submitting…' : 'I have paid — submit for verification'}</button></form>
        <button className="text-btn" onClick={() => { setLookup(l => ({ ...l, order_number: checkoutResult.order_number })); setView('track'); }}>Track this order instead <ArrowRight size={15}/></button>
      </section></main>}

    {view === 'track' && <main className="inner-page"><span className="eyebrow">ORDER UPDATES</span><h1>Track your order</h1><div className="track-layout"><form className="form-card" onSubmit={findCustomerOrder}><h3>Find your Zelvy order</h3><label>Order number<input required value={lookup.order_number} onChange={e => setLookup({ ...lookup, order_number: e.target.value.toUpperCase() })} placeholder="ZLV-XXXXXXXXXX"/></label><label>Mobile number used at checkout<input required inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} value={lookup.phone} onChange={e => setLookup({ ...lookup, phone: e.target.value })} placeholder="10-digit mobile"/></label><button className="primary full" disabled={loading}>{loading ? 'Looking up…' : 'Find order'}</button><small>We use your order number and phone number to show limited order details. No customer account is needed.</small></form>
        {customerOrder && <section className="track-result"><div className="payment-order-top"><span>Order</span><strong>{customerOrder.order_number}</strong></div><div className="track-status-grid"><div><small>Order status</small><b>{statusLabel(customerOrder.status)}</b></div><div><small>Payment status</small><b className={`pill ${customerOrder.payment_status}`}>{statusLabel(customerOrder.payment_status)}</b></div></div><div className="track-items">{customerOrder.items.map((item, index) => <div key={`${item.product_name}-${index}`}><span>{item.product_name} · {item.variant_label} × {item.quantity}</span><b>{money(item.line_total_paise)}</b></div>)}</div><div className="summary-total"><span>Total incl. shipping</span><strong>{money(customerOrder.total_paise)}</strong></div>{customerOrder.payment_status === 'rejected' && <p className="warning-note">Payment needs attention: {customerOrder.payment_review_note || 'Please contact Zelvy before making another payment.'}</p>}{customerOrder.payment_status === 'submitted' && <p className="info-note">Your UPI reference has been submitted. Zelvy is reviewing it. Do not pay a second time while verification is pending.</p>}{['pending','rejected'].includes(customerOrder.payment_status) && customerOrder.payment_method === 'UPI_MANUAL' && checkoutResult && <button className="primary full" onClick={() => { setPaymentRef(''); setView('payment'); }}>{customerOrder.payment_status === 'rejected' ? 'Submit a new payment reference' : 'Continue UPI payment'}</button>}{customerOrder.tracking_number && <p className="info-note">Courier tracking reference: <b>{customerOrder.tracking_number}</b></p>}</section>}
      </div></main>}

    {view === 'admin' && <main className="inner-page admin-page">{!admin ? <div className="login-card"><div className="login-icon"><LogIn/></div><span className="eyebrow">ZELVY CONTROL ROOM</span><h1>Admin sign in</h1><p>Only the authorised store administrator can access this area.</p><form onSubmit={adminLogin}><label>Email<input type="email" required autoComplete="username" value={login.email} onChange={e => setLogin({ ...login, email: e.target.value })}/></label><label>Password<input type="password" required autoComplete="current-password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })}/></label><button className="primary full" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'} <ArrowRight size={17}/></button></form><small>Administrator access is granted privately in Supabase. There is no public admin registration.</small></div> : <>
      <div className="admin-heading"><div><span className="eyebrow">STORE MANAGEMENT</span><h1>Good day, admin.</h1><p>{sessionEmail}</p></div><button className="outline-btn" onClick={signOut}><LogOut size={16}/> Sign out</button></div>
      <div className="admin-tabs">{([['overview','Overview',BarChart3],['products','Products',Package],['inventory','Inventory',SlidersHorizontal],['orders','Orders & payments',ClipboardList],['reports','Reports',TrendingUp],['design','Design studio',Palette],['settings','Store settings',Settings]] as const).map(([key, label, Icon]) => <button key={key} className={adminTab === key ? 'active' : ''} onClick={() => setAdminTab(key)}><Icon size={16}/>{label}{key === 'orders' && orderStats.paymentReview > 0 && <i className="tab-count">{orderStats.paymentReview}</i>}</button>)}</div>

      {adminTab === 'overview' && <><div className="stats-grid"><article className="stat-card"><small>Total orders</small><strong>{orderStats.total}</strong><span>All recorded orders</span></article><article className="stat-card"><small>Needs attention</small><strong>{orderStats.newOrders}</strong><span>New or confirmed orders</span></article><article className="stat-card alert-stat"><small>Payment reviews</small><strong>{orderStats.paymentReview}</strong><span>Customers submitted UPI references</span></article><article className="stat-card"><small>Verified collections</small><strong>{money(orderStats.gross)}</strong><span>UPI paid + COD collected</span></article></div><section className="admin-panel report-teaser"><div><span className="eyebrow">BUSINESS INTELLIGENCE</span><h3>Understand what customers love</h3><p>Review category-wise sales, best-selling achar, verified collections and monthly performance.</p></div><button className="primary" onClick={() => setAdminTab('reports')}>Open reports <ArrowRight size={16}/></button></section><section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">ACTION REQUIRED</span><h3>Payments waiting for review</h3></div><button className="text-btn" onClick={() => setAdminTab('orders')}>View all orders <ArrowRight size={15}/></button></div>{orders.filter(o => o.payment_status === 'submitted').length === 0 ? <p className="empty">No UPI payments waiting for review.</p> : orders.filter(o => o.payment_status === 'submitted').slice(0, 5).map(order => <PaymentReviewCard key={order.id} order={order} onReview={reviewPayment}/> )}</section><section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h3>Recent orders</h3></div><button className="text-btn" onClick={() => setAdminTab('orders')}>Open orders <ArrowRight size={15}/></button></div>{orders.slice(0, 5).map(order => <OrderCard key={order.id} order={order} onStatus={updateOrderStatus} onReview={reviewPayment}/>)}</section></>}

      {adminTab === 'products' && <div className="admin-columns admin-feature-layout"><form className="form-card" onSubmit={saveProduct}><h3>{editingProduct ? 'Edit product' : 'Add a product'}</h3><label>Product name<input required minLength={2} value={productForm.name} onChange={e => setProductForm({ ...productForm, name: e.target.value })}/></label><label>Description<textarea rows={3} value={productForm.description} onChange={e => setProductForm({ ...productForm, description: e.target.value })}/></label><label>Category<input required value={productForm.category} onChange={e => setProductForm({ ...productForm, category: e.target.value })}/></label><label>Sold count to display on storefront<input type="number" min="0" step="1" value={productForm.sold} onChange={e => setProductForm({ ...productForm, sold: e.target.value })}/><small>Set your verified lifetime sold quantity for this product. Update it as sales grow.</small></label><label>Product photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setUpload(e.target.files?.[0] ?? null)}/><small>JPG, PNG or WebP · Up to 5 MB</small></label><div className="form-grid"><label>First jar price (₹)<input type="number" min="1" step="1" required value={productForm.price} onChange={e => setProductForm({ ...productForm, price: e.target.value })}/></label><label>Jar weight (g)<input type="number" min="1" required value={productForm.weight} onChange={e => setProductForm({ ...productForm, weight: e.target.value })}/></label><label>Opening stock<input type="number" min="0" required value={productForm.stock} onChange={e => setProductForm({ ...productForm, stock: e.target.value })}/></label></div><button className="primary full" disabled={loading}><ImagePlus size={17}/>{loading ? 'Saving…' : editingProduct ? 'Save changes' : 'Add product'}</button>{editingProduct && <button type="button" className="outline-btn full" onClick={clearProductForm}>Cancel editing</button>}</form>
        <section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">CATALOGUE</span><h3>Your products</h3></div><span className="muted-label">{products.length} products</span></div>{products.map(product => <div className="admin-product" key={product.id}><img src={product.image_urls?.[0] || fallbackImage} alt=""/><div><b>{product.name}</b><small>{product.variants.map(v => `${v.label}: ${v.stock_qty} stock`).join(' · ') || 'No variants'}</small><small>{product.is_active ? 'Visible in shop' : 'Hidden from shop'} · {(product as any).display_sold_count ?? 0} shown as sold</small></div><button className="icon-btn" onClick={() => startEditProduct(product)} title="Edit"><Edit3 size={16}/></button><button className="icon-btn" onClick={() => void toggleProduct(product)} title={product.is_active ? 'Hide' : 'Publish'}><Eye size={16}/></button></div>)}</section></div>}

      {adminTab === 'inventory' && <><div className="admin-columns"><form className="form-card" onSubmit={addVariant}><h3>Add another jar size</h3><label>Product<select name="product_id" required defaultValue=""><option value="" disabled>Choose product</option>{products.map(product => <option value={product.id} key={product.id}>{product.name}</option>)}</select></label><div className="form-grid"><label>Weight (g)<input name="weight" type="number" min="1" required defaultValue="500"/></label><label>Price (₹)<input name="price" type="number" min="1" required/></label><label>Opening stock<input name="stock" type="number" min="0" required defaultValue="0"/></label></div><button className="primary full" disabled={loading}><Plus size={16}/> Add jar size</button></form><section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">STOCK CONTROL</span><h3>Inventory by jar size</h3></div><span className="muted-label">{products.reduce((n, p) => n + p.variants.length, 0)} variants</span></div>{products.flatMap(p => p.variants.map(v => ({ product: p, variant: v }))).map(({ product, variant }) => <div className="inventory-row" key={variant.id}><div><b>{product.name}</b><small>{variant.label}</small></div><label>Selling price (₹)<input type="number" min="1" step="0.01" value={priceDrafts[variant.id] ?? String(variant.price_paise / 100)} onChange={e => setPriceDrafts({ ...priceDrafts, [variant.id]: e.target.value })}/></label><label>Stock<input type="number" min="0" value={stockDrafts[variant.id] ?? String(variant.stock_qty)} onChange={e => setStockDrafts({ ...stockDrafts, [variant.id]: e.target.value })}/></label><button className="outline-btn" onClick={() => void saveStock(variant.id, variant.price_paise)}>Save</button></div>)}</section></div></>}

      {adminTab === 'orders' && <section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">SALES & FULFILMENT</span><h3>Orders and payment verification</h3></div><button className="outline-btn" onClick={() => void loadOrders()}>Refresh</button></div><div className="order-toolbar"><label className="search"><Search size={16}/><input placeholder="Search order, name or phone" value={orderSearch} onChange={e => setOrderSearch(e.target.value)}/></label><select value={orderFilter} onChange={e => setOrderFilter(e.target.value)}><option value="all">All orders</option><option value="payment-review">Awaiting payment review</option><option value="paid">Paid</option><option value="collected">COD collected</option><option value="pending">Payment pending</option><option value="rejected">Payment rejected</option><option value="new">New</option><option value="packing">Packing</option><option value="dispatched">Dispatched</option><option value="delivered">Delivered</option><option value="cancelled">Cancelled</option></select></div>{visibleOrders.length ? visibleOrders.map(order => <OrderCard key={order.id} order={order} onStatus={updateOrderStatus} onReview={reviewPayment}/>) : <p className="empty">No orders match this filter.</p>}</section>}

      {adminTab === 'reports' && <section className="reports-view">
        <div className="reports-head"><div><span className="eyebrow">ZELVY BUSINESS INTELLIGENCE</span><h2>Sales & performance</h2><p>Numbers below use recorded orders. Sold units count verified, delivered orders only; revenue counts verified UPI payments and collected COD orders, excluding cancellations.</p></div><div className="report-actions"><button className="outline-btn" onClick={exportReportCsv} disabled={!reportOrders.length}>Export CSV</button><button className="outline-btn" onClick={() => void loadReports()} disabled={loading}>Refresh report</button></div></div>
        <div className="stats-grid report-stats"><article className="stat-card"><small>Recorded orders</small><strong>{reportMetrics.totalOrders}</strong><span>Orders found in database</span></article><article className="stat-card"><small>Delivered orders</small><strong>{reportMetrics.deliveredOrders}</strong><span>Delivered with verified payment</span></article><article className="stat-card"><small>Verified revenue</small><strong>{money(reportMetrics.verifiedRevenue)}</strong><span>Paid UPI + collected COD</span></article><article className="stat-card"><small>Units sold</small><strong>{reportMetrics.deliveredUnits}</strong><span>Delivered, verified jars</span></article></div>
        <div className="report-grid"><section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">CATEGORY PERFORMANCE</span><h3>Jars sold by category</h3></div></div>{reportMetrics.categories.length ? reportMetrics.categories.map(([name, units]) => <div className="bar-row" key={name}><div><b>{name}</b><strong>{units} sold</strong></div><span><i style={{ width: `${Math.max(4, units / Math.max(1, ...reportMetrics.categories.map(x => x[1])) * 100)}%` }}/></span></div>) : <p className="empty">No verified delivered sales yet. Sales will appear here after orders are marked delivered and paid/collected.</p>}</section>
        <section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">TOP PICKS</span><h3>Best-selling products</h3></div></div>{reportMetrics.products.length ? reportMetrics.products.map(([name, units], i) => <div className="rank-row" key={name}><span>{String(i+1).padStart(2,'0')}</span><b>{name}</b><strong>{units} jars</strong></div>) : <p className="empty">Product rankings will appear after verified deliveries.</p>}</section>
        <section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">COLLECTIONS</span><h3>Monthly revenue</h3></div></div>{reportMetrics.months.length ? reportMetrics.months.map(([month, paise]) => <div className="rank-row" key={month}><span>{month}</span><b>Verified collections</b><strong>{money(paise)}</strong></div>) : <p className="empty">No verified revenue recorded yet.</p>}</section>
        <section className="admin-panel"><div className="panel-heading"><div><span className="eyebrow">ORDER HEALTH</span><h3>Operations snapshot</h3></div></div><div className="health-grid"><div><small>Cancelled</small><b>{reportMetrics.cancelledOrders}</b></div><div><small>Payment pending / review</small><b>{reportMetrics.pendingPayments}</b></div><div><small>Tracked records</small><b>{reportOrders.length}{reportOrders.length >= 10000 ? '+' : ''}</b></div></div><p className="fine-print report-note">Reports load up to 10,000 most recent orders to keep the dashboard responsive. Product/category sold totals are based on completed, payment-verified deliveries.</p></section></div>
      </section>}

      {adminTab === 'design' && <div className="design-studio">
        <div className="design-intro"><span className="eyebrow"><Palette size={14}/> STOREFRONT DESIGN CONTROL</span><h2>Make Zelvy feel like Zelvy.</h2><p>Edit the home banner carousel, owner presentation, story and brand colours here. Changes publish to the customer storefront after saving.</p></div>
        <form className="form-card design-form" onSubmit={saveDesign}>
          <div className="panel-heading"><div><span className="eyebrow">BRAND IDENTITY</span><h3>Storefront basics</h3></div><span className="muted-label">Live preview ready</span></div>
          <div className="form-grid"><label>Owner name<input value={designForm.owner_name} onChange={e => setDesignForm({ ...designForm, owner_name: e.target.value })}/></label><label>Brand tagline<input value={designForm.brand_tagline} onChange={e => setDesignForm({ ...designForm, brand_tagline: e.target.value })}/></label><label className="wide">Announcement bar text<input value={designForm.announcement_text} onChange={e => setDesignForm({ ...designForm, announcement_text: e.target.value })}/></label><label>Primary brand colour<input type="color" value={designForm.theme_primary} onChange={e => setDesignForm({ ...designForm, theme_primary: e.target.value })}/></label><label>Accent colour<input type="color" value={designForm.theme_accent} onChange={e => setDesignForm({ ...designForm, theme_accent: e.target.value })}/></label></div>
          <div className="panel-heading"><div><span className="eyebrow">HOMEPAGE CAROUSEL</span><h3>Featured banner slides</h3></div><span className="muted-label">{designForm.hero_slides.length} slides · auto rotating</span></div>
          {designForm.hero_slides.map((slide, index) => <div className="slide-editor" key={index}><div className="slide-editor-head"><b>Slide {index+1}</b><span>Owner name is automatically shown on every slide</span></div><div className="form-grid"><label>Small heading<input value={slide.eyebrow} onChange={e => setDesignForm(old => ({ ...old, hero_slides: old.hero_slides.map((x,i) => i === index ? { ...x, eyebrow: e.target.value } : x) }))}/></label><label>Button label<input value={slide.cta_label} onChange={e => setDesignForm(old => ({ ...old, hero_slides: old.hero_slides.map((x,i) => i === index ? { ...x, cta_label: e.target.value } : x) }))}/></label><label className="wide">Banner title<input value={slide.title} onChange={e => setDesignForm(old => ({ ...old, hero_slides: old.hero_slides.map((x,i) => i === index ? { ...x, title: e.target.value } : x) }))}/></label><label className="wide">Banner description<textarea rows={2} value={slide.body} onChange={e => setDesignForm(old => ({ ...old, hero_slides: old.hero_slides.map((x,i) => i === index ? { ...x, body: e.target.value } : x) }))}/></label><label className="wide">Banner image URL<input value={slide.image_url} onChange={e => setDesignForm(old => ({ ...old, hero_slides: old.hero_slides.map((x,i) => i === index ? { ...x, image_url: e.target.value } : x) }))} placeholder="Paste image URL or upload below"/></label><label className="wide">Or upload banner image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => e.target.files?.[0] && void uploadHeroImage(index, e.target.files[0])}/><small>JPG, PNG or WebP · Maximum 5 MB</small></label></div>{slide.image_url && <img className="slide-preview" src={slide.image_url} alt={`Slide ${index+1} preview`}/>}</div>)}
          <div className="panel-heading"><div><span className="eyebrow">OUR STORY</span><h3>Homepage story section</h3></div></div><label>Story eyebrow<input value={designForm.home_eyebrow} onChange={e => setDesignForm({ ...designForm, home_eyebrow: e.target.value })}/></label><label>Story heading<input value={designForm.home_story_title} onChange={e => setDesignForm({ ...designForm, home_story_title: e.target.value })}/></label><label>Story description<textarea rows={4} value={designForm.home_story_text} onChange={e => setDesignForm({ ...designForm, home_story_text: e.target.value })}/></label><label>Story image URL<input value={designForm.home_story_image_url} onChange={e => setDesignForm({ ...designForm, home_story_image_url: e.target.value })} placeholder="Paste image URL or upload below"/></label><label>Upload story image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => e.target.files?.[0] && void uploadStoryImage(e.target.files[0])}/></label>{designForm.home_story_image_url && <img className="slide-preview" src={designForm.home_story_image_url} alt="Story preview"/>}<div className="panel-heading"><div><span className="eyebrow">SHOP SECTION</span><h3>Product catalogue heading</h3></div></div><label>Section eyebrow<input value={designForm.shop_section_eyebrow} onChange={e => setDesignForm({ ...designForm, shop_section_eyebrow: e.target.value })}/></label><label>Section title<input value={designForm.shop_section_title} onChange={e => setDesignForm({ ...designForm, shop_section_title: e.target.value })}/></label><label>Section subtitle<input value={designForm.shop_section_description} onChange={e => setDesignForm({ ...designForm, shop_section_description: e.target.value })}/></label><button className="primary full" disabled={loading}>{loading ? 'Publishing design…' : 'Save & publish storefront design'} <Sparkles size={16}/></button>
        </form>
      </div>}

      {adminTab === 'settings' && <div className="settings-layout"><form className="form-card" onSubmit={updateSettings}><span className="eyebrow">STORE PREFERENCES</span><h3>Payment and delivery settings</h3><label>UPI ID (for example, yourname@bank)<input value={settingsForm.upi_id} onChange={e => setSettingsForm({ ...settingsForm, upi_id: e.target.value })} placeholder="yourshop@upi"/></label><label>UPI account display name<input value={settingsForm.upi_name} onChange={e => setSettingsForm({ ...settingsForm, upi_name: e.target.value })}/></label><label>UPI QR image URL<input value={settingsForm.upi_qr_url} onChange={e => setSettingsForm({ ...settingsForm, upi_qr_url: e.target.value })} placeholder="https://…"/></label><label>Or upload your UPI QR image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => e.target.files?.[0] && void uploadQr(e.target.files[0])}/></label>{settingsForm.upi_qr_url && <img className="qr-preview" src={settingsForm.upi_qr_url} alt="UPI QR preview"/>}<div className="toggle-row"><label><input type="checkbox" checked={settingsForm.enable_upi} onChange={e => setSettingsForm({ ...settingsForm, enable_upi: e.target.checked })}/> Enable manual UPI payments</label><label><input type="checkbox" checked={settingsForm.enable_cod} onChange={e => setSettingsForm({ ...settingsForm, enable_cod: e.target.checked })}/> Enable Cash on Delivery</label></div><div className="form-grid"><label>Shipping charge (₹)<input type="number" min="0" step="1" value={settingsForm.shipping_fee} onChange={e => setSettingsForm({ ...settingsForm, shipping_fee: e.target.value })}/></label><label>Free shipping above (₹)<input type="number" min="0" step="1" value={settingsForm.free_shipping_threshold} onChange={e => setSettingsForm({ ...settingsForm, free_shipping_threshold: e.target.value })} placeholder="Leave blank to disable"/></label></div><label>WhatsApp support number (91… digits)<input inputMode="numeric" value={settingsForm.support_whatsapp} onChange={e => setSettingsForm({ ...settingsForm, support_whatsapp: e.target.value })} placeholder="919876543210"/></label><button className="primary full" disabled={loading}>{loading ? 'Saving…' : 'Save settings'}</button></form><aside className="admin-panel settings-help"><ShieldCheck size={24}/><h3>Manual UPI verification</h3><p>Customers pay outside Zelvy using a UPI app or QR. They submit the UTR on the website. The order remains unverified until you check the incoming payment in your own UPI/bank app and choose <b>Mark as paid</b>.</p><p>A customer-entered UTR is not proof that money has reached your account. Never mark it paid solely because the customer pressed the submit button.</p><h3>Shipping</h3><p>These are simple flat-fee rules. Courier PIN-code validation and live shipping rates are not connected yet.</p></aside></div>}
    </>}</main>}

    {selected && <div className="modal-backdrop" onClick={() => setSelected(null)}><section className="product-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSelected(null)} aria-label="Close"><X/></button><img src={selected.image_urls?.[0] || fallbackImage} alt={selected.name}/><div className="modal-content"><span className="eyebrow">{selected.category}</span><h2>{selected.name}</h2><p>{selected.description}</p><h4>Choose a jar size</h4><div className="variant-list">{selected.variants.filter(v => v.is_active).map(v => <button key={v.id} className={selectedVariant?.id === v.id ? 'chosen' : ''} onClick={() => setSelectedVariant(v)} disabled={v.stock_qty < 1}><span>{v.label}<small>{v.stock_qty > 0 ? `${v.stock_qty} available` : 'Out of stock'}</small></span><b>{money(v.price_paise)}</b></button>)}</div><button className="primary full" disabled={!selectedVariant || selectedVariant.stock_qty < 1} onClick={() => selectedVariant && add(selected, selectedVariant)}>Add to bag <ShoppingBag size={17}/></button></div></section></div>}

    {view !== 'admin' && <a className="whatsapp-float" href={`https://wa.me/${settings.support_whatsapp || ''}?text=${encodeURIComponent('Hello Zelvy! I would like to know more about your homemade achar.')}`} target="_blank" rel="noreferrer" aria-label="Chat with Zelvy on WhatsApp"><MessageCircle size={24}/><span>Chat with us</span></a>}
    <footer><div className="footer-brand">ZELVY <span>{settings.brand_tagline || 'HOMEMADE ACHAR'}</span></div><p>Traditional flavours, made with care.</p><div className="footer-owner">Founded & owned by <strong>{settings.owner_name || 'Sumita Banerjee'}</strong></div>{settings.support_whatsapp && <a className="footer-contact" href={`https://wa.me/${settings.support_whatsapp}`} target="_blank" rel="noreferrer">Contact us on WhatsApp</a>}<small>© {new Date().getFullYear()} Zelvy. All rights reserved.</small></footer>
  </div>;
}

function PaymentReviewCard({ order, onReview }: { order: OrderRecord; onReview: (id: string, decision: 'paid' | 'rejected') => void }) {
  return <div className="review-card"><div><span className="pill submitted">Payment submitted</span><b>{order.order_number} · {money(order.total_paise)}</b><small>{order.customer_name} · {order.phone}</small><small>UPI reference: <strong>{order.payment_reference || 'Not provided'}</strong></small><small>Submitted: {order.payment_submitted_at ? prettyDate(order.payment_submitted_at) : '—'}</small></div><div className="review-actions"><button className="success-btn" onClick={() => onReview(order.id, 'paid')}><Check size={15}/> Mark as paid</button><button className="reject-btn" onClick={() => onReview(order.id, 'rejected')}>Reject</button></div></div>;
}
function OrderCard({ order, onStatus, onReview }: { order: OrderRecord; onStatus: (id: string, status: OrderStatus) => void; onReview: (id: string, decision: 'paid' | 'rejected') => void }) {
  const statuses: OrderStatus[] = ['new', 'confirmed', 'packing', 'dispatched', 'delivered', 'cancelled'];
  return <article className="order-card"><div className="order-card-head"><div><b>{order.order_number}</b><small>{prettyDate(order.created_at)}</small></div><strong>{money(order.total_paise)}</strong></div><div className="order-customer"><b>{order.customer_name}</b><span>{order.phone} · {order.city}, {order.state} {order.pincode}</span><span>{order.address}</span></div><div className="order-line-items">{(order.order_items ?? []).map((item, index) => <span key={`${item.product_name}-${index}`}>{item.product_name} ({item.variant_label}) × {item.quantity} — {money(item.line_total_paise)}</span>)}</div><div className="order-badges"><span className={`pill ${order.payment_status}`}>{order.payment_method === 'UPI_MANUAL' ? 'UPI · ' : 'COD · '}{statusLabel(order.payment_status)}</span><span className="pill neutral">{statusLabel(order.status)}</span>{order.payment_reference && <span className="pill neutral">UTR: {order.payment_reference}</span>}</div>{order.payment_status === 'submitted' && <div className="review-inline"><span>Check your UPI/bank statement before approving this payment.</span><div><button className="success-btn" onClick={() => onReview(order.id, 'paid')}><Check size={14}/> Mark as paid</button><button className="reject-btn" onClick={() => onReview(order.id, 'rejected')}>Reject</button></div></div>}<div className="order-footer"><label>Order progress<select value={order.status} onChange={e => onStatus(order.id, e.target.value as OrderStatus)}>{statuses.map(status => <option value={status} key={status}>{statusLabel(status)}</option>)}</select></label>{order.payment_review_note && <small>Admin note: {order.payment_review_note}</small>}</div></article>;
}
