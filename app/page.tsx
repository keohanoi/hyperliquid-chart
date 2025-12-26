import { redirect } from 'next/navigation';

export default function HomePage() {
  // Redirect to BTC chart by default
  redirect('/markets/BTC');
}
