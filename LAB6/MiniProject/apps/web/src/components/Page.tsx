import { useEffect } from 'react';
import type { ReactNode } from 'react';

/** The heading and document title of one route. */
export function Page({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} | S3T Pulse`;
  }, [title]);

  return (
    <>
      <div className="page-head">
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </div>
      {children}
    </>
  );
}
