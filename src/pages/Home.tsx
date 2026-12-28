import { useEffect, useRef } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import type { BasketContext } from '../App';
import { Benefits } from '../components/Benefits';
import { Categories } from '../components/Categories';
import { FeaturedProducts } from '../components/FeaturedProducts';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { useSectionReveal } from '../components/SectionReveal';
import { SpecialOffers } from '../components/SpecialOffers';
import { catalogueProducts, categoryName, useCatalogue, type Category, type Product } from '../lib/catalogue';

const noProducts: Product[] = [];
const noCategories: Category[] = [];

export function Home() {
  const home = useRef<HTMLDivElement>(null);
  useSectionReveal(home);
  const [params] = useSearchParams();
  const category = params.get('category');
  const selected = params.get('product');
  const { counts, adjustBasket, refreshBasket } = useOutletContext<BasketContext>();
  const featured = useCatalogue('featured');
  const offers = useCatalogue('offers');
  const categories = useCatalogue('categories');
  const featuredItems = featured.resource.status === 'ready' ? featured.resource.items : noProducts;
  const offerItems = offers.resource.status === 'ready' ? offers.resource.items : noProducts;
  const categoryItems = categories.resource.status === 'ready' ? categories.resource.items : noCategories;
  const labels = new Map(categoryItems.map(({ slug, name }) => [slug, name]));
  const visibleProducts = catalogueProducts(featuredItems, offerItems, category, selected);

  useEffect(() => {
    refreshBasket([...offerItems, ...featuredItems]);
  }, [featuredItems, offerItems, refreshBasket]);

  return (
    <div className="shell home" ref={home}>
      <Hero />
      <Categories items={categoryItems} status={categories.resource.status} selected={category} retry={categories.retry} />
      <FeaturedProducts items={visibleProducts} status={featured.resource.status}
        category={category ? labels.get(category) ?? categoryName(category) : undefined} selected={selected} counts={counts}
        categoryLabels={labels} onAdd={(product) => adjustBasket(product, 1)} retry={featured.retry}
        relatedOffers={category || selected ? { status: offers.resource.status, retry: offers.retry } : undefined} />
      <SpecialOffers items={offerItems} status={offers.resource.status} retry={offers.retry} />
      <Benefits />
      <HowItWorks />
    </div>
  );
}
