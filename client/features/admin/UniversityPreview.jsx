export function UniversityPreview() {
  return <>
    <div className="admin-section-heading">
      <h2>University Projects</h2>
      <p>Review open problems, application scoring, milestones, and funding controls.</p>
    </div>
    <section className="admin-panel" aria-labelledby="review-problem-title">
      <div className="admin-panel-heading"><div><h3 id="review-problem-title">Solar Water Pump Sizing &amp; Maintenance Guide</h3>
        <p>Open project · Standard Project Review Rubric</p></div><span className="admin-pill">Open</span></div>
      <p>Prepare a field guide and simple sizing worksheet for rural community solar borehole pumps.</p>
      <details className="admin-detail" open>
        <summary><span><strong>Island Engineering Team</strong><small>Fictional application</small></span><span className="admin-pill">Approved</span></summary>
        <p>Proposes a low-data sizing worksheet, illustrated maintenance guide, and staff handoff workshop.</p>
        <dl className="admin-application-scores">
          <div><dt>Fit with the project</dt><dd>5 / 5</dd></div>
          <div><dt>Feasibility</dt><dd>4 / 5</dd></div>
          <div><dt>Team readiness</dt><dd>4 / 5</dd></div>
          <div><dt>Community benefit</dt><dd>5 / 5</dd></div>
        </dl>
      </details>
    </section>
    <section className="admin-panel" aria-labelledby="review-milestone-title">
      <h3 id="review-milestone-title">Team milestones &amp; funding</h3>
      <article className="admin-detail"><div className="admin-panel-heading"><span><strong>Draft field guide</strong><small>Target December 18, 2026</small></span>
        <span className="admin-pill">In progress</span></div><p>One progress report recorded. No reviewer actions are enabled.</p></article>
      <article className="admin-detail"><div className="admin-panel-heading"><span><strong>Community validation workshop</strong><small>Target January 15, 2027</small></span>
        <span className="admin-pill">Planned</span></div><p>Illustrative funding release: SBD 1,500.00.</p></article>
    </section>
  </>;
}
