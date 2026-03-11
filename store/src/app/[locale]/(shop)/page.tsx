import { HeroBanner } from '@/components/home/hero-banner';
import { FeaturedCollections } from '@/components/home/featured-collections';
import { NewArrivals } from '@/components/home/new-arrivals';
import { TrendingProducts } from '@/components/home/trending-products';

export default function HomePage() {
  return (
    <>
      <HeroBanner />
      <FeaturedCollections />
      <NewArrivals />
      <TrendingProducts />
    </>
  );
}
