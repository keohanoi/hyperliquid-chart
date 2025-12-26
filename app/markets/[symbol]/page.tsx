import { HyperliquidChart } from '@/components/HyperliquidChart';
import { fetchHistoricalCandles } from '@/lib/hyperliquid/api';
import { notFound } from 'next/navigation';

interface PageProps {
  params: Promise<{ symbol: string }>;
  searchParams: Promise<{ interval?: string }>;
}

/**
 * Server Component for Market Pages
 *
 * This component:
 * 1. Receives the symbol from the URL
 * 2. Fetches historical candles server-side
 * 3. Passes data to the Client Component for rendering
 */
export default async function MarketPage({ params, searchParams }: PageProps) {
  const { symbol } = await params;
  const { interval = '15m' } = await searchParams;

  const upperSymbol = symbol.toUpperCase();

  try {
    // Fetch historical candles server-side
    const candles = await fetchHistoricalCandles(upperSymbol, interval);

    return (
      <main className="market-page">
        <div className="market-header">
          <h1 className="market-title">{upperSymbol} Perpetual</h1>
          <p className="market-subtitle">Real-time price chart</p>
        </div>

        <HyperliquidChart
          symbol={upperSymbol}
          interval={interval}
          initialData={candles}
          height={600}
          showTimeframeSelector={true}
        />
      </main>
    );
  } catch (error) {
    // Handle errors - show 404 for invalid symbols
    console.error(`Failed to fetch data for ${upperSymbol}:`, error);
    notFound();
  }
}

/**
 * Generate metadata for the page
 */
export async function generateMetadata({ params }: PageProps) {
  const { symbol } = await params;

  return {
    title: `${symbol.toUpperCase()} Chart | Hyperliquid`,
    description: `Live price chart for ${symbol.toUpperCase()} perpetual futures`,
  };
}

/**
 * Static params for common symbols (optional optimization)
 */
export function generateStaticParams() {
  return [
    { symbol: 'BTC' },
    { symbol: 'ETH' },
    { symbol: 'SOL' },
  ];
}
