import { Link } from 'react-router';

import { Page } from '../components/Page.tsx';

export function NotFoundPage({ what = 'page' }: { what?: string }) {
  return (
    <Page title="Not found" intro={`This ${what} does not exist or was removed.`}>
      <p>
        <Link to="/">Go to the evidence feed</Link>
      </p>
    </Page>
  );
}
