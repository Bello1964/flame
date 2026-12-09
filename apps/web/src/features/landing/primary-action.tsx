import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSession } from '@/features/auth/session';
import { useHydrated } from '@/lib/use-hydrated';

/**
 * The landing page's main call to action, in Oxide: "Sign in" for visitors, or a way
 * straight into the organisation for someone already signed in. While the session is being
 * checked it shows "Sign in", which is correct for most visitors and harmless for the rest.
 */
export function PrimaryAction() {
  const session = useSession();
  // Until hydration ends, render what the pre-rendered page has: the signed-out action.
  const data = useHydrated() ? session.data : undefined;
  const first = data?.memberships[0];
  const signedIn = Boolean(data);

  return (
    <Button
      asChild
      size="lg"
      className="h-12 rounded-sm px-6 focus-visible:ring-oxide-on-dark focus-visible:ring-offset-basalt"
    >
      <Link to={signedIn ? '/app' : '/login'}>
        {signedIn ? `Open ${first?.organisationName ?? 'Flame'}` : 'Sign in'}
        <ArrowRight aria-hidden />
      </Link>
    </Button>
  );
}
