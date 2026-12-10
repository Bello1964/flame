import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  analyticsKey,
  analyticsRefusal,
  setAnalyticsOptOut,
  type AnalyticsRefusal,
} from '@/lib/analytics';

const REFUSED_BY_BROWSER: Record<Exclude<AnalyticsRefusal, 'opted-out'>, string> = {
  gpc: 'Your browser sends the Global Privacy Control signal, so Flame sends no analytics from it.',
  dnt: 'Your browser asks sites not to track you (Do Not Track), so Flame sends no analytics from it.',
};

/** The privacy notice's analytics switch for this browser (lib/analytics.ts). */
export function AnalyticsChoice() {
  const [refusal, setRefusal] = useState(analyticsRefusal);
  const [storageBlocked, setStorageBlocked] = useState(false);
  const enabled = analyticsKey() !== null;

  if (refusal === 'gpc' || refusal === 'dnt') {
    return <p className="font-medium">{REFUSED_BY_BROWSER[refusal]}</p>;
  }
  if (!enabled) {
    return (
      <p className="font-medium" role="status">
        Analytics is not switched on for this site at the moment, so nothing is sent.
      </p>
    );
  }
  const off = refusal === 'opted-out';
  return (
    <div className="space-y-3 rounded-md border border-border bg-card p-4">
      <p className="text-sm" role="status">
        {off ? 'Analytics is turned off in this browser.' : 'Analytics is on in this browser.'}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          const stored = setAnalyticsOptOut(!off);
          setStorageBlocked(!stored);
          setRefusal(analyticsRefusal());
        }}
      >
        {off ? 'Turn analytics back on' : 'Turn analytics off in this browser'}
      </Button>
      {storageBlocked && (
        <p className="text-sm text-destructive" role="alert">
          Your browser would not store the choice. Turning on Global Privacy Control or Do Not Track
          in its settings has the same effect.
        </p>
      )}
    </div>
  );
}
