import React, { useEffect, useState } from 'react';
import { ImpactMap } from './ImpactMap.jsx';

const pillars = [
  { name: 'Education', description: 'Supporting opportunities to learn and grow.' },
  { name: 'Basic human needs', description: 'Working alongside communities on essentials such as water and shelter.' },
  { name: 'Job creation', description: 'Helping local businesses create work and build skills.' },
];

export function PublicApp() {
  const [overview, setOverview] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/overview', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Overview unavailable');
        return response.json();
      })
      .then(setOverview)
      .catch((error) => { if (error.name !== 'AbortError') setOverview({ status: 'unavailable' }); });
    return () => controller.abort();
  }, []);
  return <>
    <section className="hero">
      <p className="eyebrow">Solomon Islands</p>
      <h1>Local care. Lasting opportunity.</h1>
      <p className="lead">Solomon Rise &amp; Care Association works across education, basic human needs, and job creation. This is the starting point for the public site.</p>
      <a className="button" href="#our-work">Explore our work</a>
    </section>
    <section className="section" id="our-work" aria-labelledby="work-title">
      <p className="eyebrow">Our work</p><h2 id="work-title">Three connected pillars</h2>
      <div className="card-grid">{pillars.map(({ name, description }) =>
        <article className="card" key={name}><h3>{name}</h3><p>{description}</p></article>)}</div>
    </section>
    <section className="section narrow" aria-labelledby="results-title">
      <p className="eyebrow">Accountable results</p><h2 id="results-title">Results will come from approved field reports</h2>
      <p>{overview?.status === 'unavailable' ? 'Results are temporarily unavailable.' : 'There are no approved reports to display yet. We will show dated, verified figures here when staff approve field reports.'}</p>
    </section>
    <ImpactMap />
  </>;
}
