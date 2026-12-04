import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PageCopy, usePublicContent } from './PublicContent.jsx';
import { PageBanner, resolveBannerProps } from './PageBanner.jsx';
import { ORG_SHORT_NAME } from '../../../server/lib/org-brand.js';
import { SoftCtaBand } from './PublicLayout.jsx';
import './businesses-university.css';

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

function formatDate(isoDate) {
  if (!isoDate) return null;
  const parsed = new Date(`${String(isoDate).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  return DATE_FORMAT.format(parsed);
}

function createRetryKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `univ_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `univ_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function statusBadge(status) {
  if (status === 'open') return { className: 'src-badge', label: 'Open' };
  if (status === 'awarded') return { className: 'src-badge src-badge--explore', label: 'Awarded' };
  return { className: 'src-badge src-badge--closed', label: 'Closed' };
}

export function UniversityBoardPage({ onNavigate, editorialProblems }) {
  const content = usePublicContent();
  const [state, setState] = useState({
    loading: true,
    error: false,
    sampleMode: false,
    intakeAvailable: false,
    projects: [],
  });
  const [pillarFilter, setPillarFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/university/projects', { signal: controller.signal, cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Board unavailable');
        return response.json();
      })
      .then((result) => {
        if (!controller.signal.aborted) {
          setState({
            loading: false,
            error: false,
            sampleMode: Boolean(result.sampleMode),
            intakeAvailable: Boolean(result.intakeAvailable),
            projects: Array.isArray(result.projects) ? result.projects : [],
          });
        }
      })
      .catch((caught) => {
        if (caught.name !== 'AbortError' && !controller.signal.aborted) {
          setState({ loading: false, error: true, sampleMode: false, intakeAvailable: false, projects: [] });
        }
      });
    return () => controller.abort();
  }, []);

  const pillarOptions = useMemo(() => {
    const unique = new Set(state.projects.map((item) => item.pillar).filter(Boolean));
    return Array.from(unique).sort();
  }, [state.projects]);

  const visibleProjects = useMemo(() => {
    return state.projects.filter((project) => {
      if (pillarFilter !== 'all' && project.pillar !== pillarFilter) return false;
      if (statusFilter !== 'all' && project.status !== statusFilter) return false;
      return true;
    });
  }, [state.projects, pillarFilter, statusFilter]);

  const hasSamples = state.sampleMode || state.projects.some((item) => item.isSample);
  const fundingRange = content('university.university-intro.funding-range').trim();
  const globalDeadline = content('university.university-intro.deadline').trim();
  const banner = resolveBannerProps(content, 'university', {
    image: 'graphic:solomon-archipelago',
    focal: 'center 50%',
    scrim: 'soft',
  });
  const bannerMetaParts = [];
  if (fundingRange) bannerMetaParts.push(<span key="f">Funding range: <strong>{fundingRange}</strong></span>);
  if (globalDeadline) bannerMetaParts.push(<span key="d">Current application deadline: <strong>{globalDeadline}</strong></span>);

  return (
    <>
      <PageBanner
        copyFields={{ eyebrow: 'university.university-intro.1', title: 'university.university-intro.2', subtitle: 'university.university-intro.3' }}
        headingId="university-board-heading"
        eyebrow={content('university.university-intro.1')}
        title={content('university.university-intro.2')}
        subtitle={content('university.university-intro.3')}
        meta={
          bannerMetaParts.length > 0 ? (
            <>
              {bannerMetaParts[0]}
              {bannerMetaParts[1] && <> · {bannerMetaParts[1]}</>}
            </>
          ) : null
        }
        {...banner}
      />

      <section className="src-band src-band--cream" aria-label="How university projects work">
        <div className="src-container">
          <p className="src-muted src-measure"><PageCopy fieldId="university.university-intro.4" /></p>

          <div className="src-detail-section src-board-overview">
            <div>
              <h2><PageCopy fieldId="university.university-intro.how-heading" /></h2>
              <ol className="src-steps-plain">
                <li>
                  <strong><PageCopy fieldId="university.university-intro.process-1-heading" /></strong> — <PageCopy fieldId="university.university-intro.process-1-description" />
                </li>
                <li>
                  <strong><PageCopy fieldId="university.university-intro.process-2-heading" /></strong> — <PageCopy fieldId="university.university-intro.process-2-description" />
                </li>
                <li>
                  <strong><PageCopy fieldId="university.university-intro.process-3-heading" /></strong> — <PageCopy fieldId="university.university-intro.process-3-description" />
                </li>
                <li>
                  <strong><PageCopy fieldId="university.university-intro.process-4-heading" /></strong> — <PageCopy fieldId="university.university-intro.process-4-description" />
                </li>
              </ol>
            </div>

            <div>
              <h2><PageCopy fieldId="university.university-intro.constraints-heading" /></h2>
              <p className="src-muted">
                <PageCopy fieldId="university.university-intro.local-constraints" />
              </p>
            </div>
          </div>

          <section className="src-detail-section" aria-labelledby="open-problems-heading">
            <h2 id="open-problems-heading"><PageCopy fieldId="university.university-intro.problems-heading" /></h2>
            {editorialProblems}

            {hasSamples && (
              <div className="src-sample-banner" role="note">
                <strong>Sample projects shown for preview.</strong> Replace with real {ORG_SHORT_NAME}-approved problems before launch. Sample records are excluded from production publishing.
              </div>
            )}

            {state.loading && (
              <p role="status" className="src-muted">
                Loading open university projects…
              </p>
            )}

            {state.error && (
              <p role="alert" className="src-muted">
                The project board is temporarily unavailable. Please try again shortly, or reach out on our contact page.
              </p>
            )}

            {!state.loading && !state.error && state.projects.length > 1 && (
              <div className="src-filter-bar" role="region" aria-label="Filter projects">
                <label>
                  Pillar
                  <select value={pillarFilter} onChange={(e) => setPillarFilter(e.target.value)}>
                    <option value="all">All pillars</option>
                    {pillarOptions.map((pillar) => (
                      <option key={pillar} value={pillar}>
                        {pillar}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Status
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="all">All statuses</option>
                    <option value="open">Open</option>
                    <option value="closed">Closed</option>
                    <option value="awarded">Awarded</option>
                  </select>
                </label>
              </div>
            )}

            {!state.loading && !state.error && state.projects.length === 0 && !editorialProblems && (
              <div className="src-measure" style={{ marginTop: 'var(--space-2)' }}>
                <p>
                  There are no open university projects posted right now. If your university class or student team would like to work with {ORG_SHORT_NAME}, send us a note below and we will let you know when new problems open.
                </p>
              </div>
            )}

            {!state.loading && !state.error && state.projects.length > 0 && visibleProjects.length === 0 && (
              <p className="src-muted" style={{ marginTop: 'var(--space-2)' }}>
                No projects match those filters. Try choosing “All pillars” or “All statuses.”
              </p>
            )}

            {!state.loading && !state.error && visibleProjects.length > 0 && (
              <div className="src-catalog-grid src-catalog-grid--three">
                {visibleProjects.map((project) => {
                  const badge = statusBadge(project.status);
                  const deadlineText = formatDate(project.deadline) || globalDeadline;
                  return (
                    <article className="src-card src-catalog-card" key={project.slug} data-preview-managed="university">
                      <div className="src-meta-row">
                        <span className={badge.className}>{badge.label}</span>
                        {project.isSample && (
                          <span className="src-badge src-badge--sample">Sample project</span>
                        )}
                      </div>
                      <h3>{project.title}</h3>
                      <p className="src-small src-muted">
                        {project.pillar}{deadlineText ? ` · Deadline: ${deadlineText}` : ''}
                      </p>
                      <p className="src-muted">{project.summary}</p>
                      {project.skillsWanted.length > 0 && (
                        <ul className="src-skill-list" aria-label="Skills wanted">
                          {project.skillsWanted.map((skill) => (
                            <li className="src-skill-tag" key={skill}>
                              {skill}
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="src-catalog-card__foot">
                        <a
                          className="src-link"
                          href={`/university-projects/${project.slug}`}
                          onClick={(e) => onNavigate(e, `/university-projects/${project.slug}`)}
                        >
                          <PageCopy fieldId="university.university-intro.project-link" />
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </section>

      <SoftCtaBand
        eyebrow={<PageCopy fieldId="university.university-intro.cta-eyebrow" />}
        heading={<PageCopy fieldId="university.university-intro.cta-heading" />}
        body={<PageCopy fieldId="university.university-intro.cta-body" />}
        buttonLabel={<PageCopy fieldId="university.university-intro.cta-button" />}
        href="/contact?type=university&from=university-projects"
        onNavigate={onNavigate}
      />
    </>
  );
}

export function UniversityProjectDetailPage({ slug, onNavigate }) {
  const content = usePublicContent();
  const [state, setState] = useState({
    loading: true,
    notFound: false,
    error: false,
    project: null,
    intakeAvailable: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true, notFound: false, error: false, project: null, intakeAvailable: false });
    fetch(`/api/public/university/projects/${encodeURIComponent(slug)}`, {
      signal: controller.signal,
      cache: 'no-store',
    })
      .then((response) => {
        if (response.status === 404) {
          if (!controller.signal.aborted) {
            setState({ loading: false, notFound: true, error: false, project: null, intakeAvailable: false });
          }
          return null;
        }
        if (!response.ok) throw new Error('Project unavailable');
        return response.json();
      })
      .then((result) => {
        if (result && !controller.signal.aborted) {
          setState({
            loading: false,
            notFound: false,
            error: false,
            project: result.project || null,
            intakeAvailable: Boolean(result.intakeAvailable),
          });
        }
      })
      .catch((caught) => {
        if (caught.name !== 'AbortError' && !controller.signal.aborted) {
          setState({ loading: false, notFound: false, error: true, project: null, intakeAvailable: false });
        }
      });
    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (state.project?.title) {
      document.title = `${state.project.title} — University Projects — Solomon Rise & Care Association`;
    }
  }, [state.project]);

  if (state.loading) {
    return (
      <section className="src-band src-band--cream">
        <div className="src-container src-measure">
          <p role="status" className="src-muted">Loading project details…</p>
        </div>
      </section>
    );
  }

  if (state.notFound || state.error || !state.project) {
    return (
      <section className="src-band src-band--cream">
        <div className="src-container src-measure">
          <p className="src-eyebrow">University project board</p>
          <h1>{state.notFound ? 'Project not found' : 'Project details unavailable'}</h1>
          <p className="src-lead">
            {state.notFound
              ? 'We could not find a published university project at that address.'
              : 'We could not load this project right now. Please try again in a moment.'}
          </p>
          <a
            className="src-link"
            href="/university-projects"
            onClick={(e) => onNavigate(e, '/university-projects')}
          >
            ← Back to University Project Board
          </a>
        </div>
      </section>
    );
  }

  const project = state.project;
  const badge = statusBadge(project.status);
  const globalDeadline = content('university.university-intro.deadline').trim();
  const deadlineText = formatDate(project.deadline) || globalDeadline;
  const banner = resolveBannerProps(content, 'university', {
    image: 'graphic:solomon-archipelago',
    focal: 'center 50%',
    scrim: 'soft',
  });

  return (
    <>
      <PageBanner
        headingId="project-detail-heading"
        eyebrow={project.pillar}
        title={project.title}
        subtitle={project.summary}
        meta={deadlineText ? `Deadline: ${deadlineText}` : null}
        backLink={
          <a
            className="src-link"
            href="/university-projects"
            onClick={(e) => onNavigate(e, '/university-projects')}
          >
            ← Back to University Project Board
          </a>
        }
        {...banner}
        compact
      />

      <section className="src-band src-band--cream" aria-label={`${project.title} details`}>
        <div className="src-container src-measure">
          <div className="src-meta-row">
            <span className={badge.className}>{badge.label}</span>
            {project.isSample && (
              <span className="src-badge src-badge--sample">Sample project</span>
            )}
            <span className="src-small src-muted">
              {project.pillar}{deadlineText ? ` · Deadline: ${deadlineText}` : ''}
            </span>
          </div>

          {project.isSample && (
          <div className="src-sample-banner" role="note">
            <strong>Sample project:</strong> This is a preview problem grounded in {ORG_SHORT_NAME}’s documented context. Real {ORG_SHORT_NAME}-approved problems replace sample records in production.
          </div>
        )}

        <div className="src-detail-section src-prose">
          <h2>The problem</h2>
          <p>{project.problemDescription}</p>
        </div>

        {project.desiredOutcome && (
          <div className="src-detail-section src-prose">
            <h2>What a good solution looks like</h2>
            <p>{project.desiredOutcome}</p>
          </div>
        )}

        <div className="src-detail-section src-prose">
          <h2>Operating constraints</h2>
          <p>
            {project.constraints ||
              'Must run on low-cost Android phones, handle slow or expensive data and spotty power, and avoid video or heavy downloads.'}
          </p>
        </div>

        {project.srCSupport && (
          <div className="src-detail-section src-prose">
            <h2>What {ORG_SHORT_NAME} can provide</h2>
            <p>{project.srCSupport}</p>
          </div>
        )}

        {project.milestonesOutline && (
          <div className="src-detail-section src-prose">
            <h2>Deliverables and milestones</h2>
            <p className="src-milestones-text">{project.milestonesOutline}</p>
          </div>
        )}

        {project.skillsWanted.length > 0 && (
          <div className="src-detail-section">
            <h2>Skills wanted</h2>
            <ul className="src-skill-list">
              {project.skillsWanted.map((skill) => (
                <li className="src-skill-tag" key={skill}>
                  {skill}
                </li>
              ))}
            </ul>
          </div>
        )}

        {project.publicRubric?.criteria?.length > 0 && (
          <div className="src-detail-section src-prose">
            <h2>How we review applications</h2>
            {project.publicRubric.description && <p>{project.publicRubric.description}</p>}
            <ul>
              {project.publicRubric.criteria.map((criterion, idx) => (
                <li key={criterion.name || idx}>
                  <strong>{criterion.name}</strong> (up to {criterion.maxPoints} points): {criterion.description}
                </li>
              ))}
            </ul>
          </div>
        )}

        {project.status === 'open' && (
          <div className="src-actions" style={{ marginTop: 'var(--space-4)' }}>
            <a
              className="src-btn src-btn--primary"
              href={`/university-projects/apply?project=${encodeURIComponent(project.slug)}`}
              onClick={(e) =>
                onNavigate(e, `/university-projects/apply?project=${encodeURIComponent(project.slug)}`)
              }
            >
              Apply for this project
            </a>
          </div>
        )}
      </div>
      </section>

      <SoftCtaBand
        eyebrow="University teams"
        heading="Have a question before applying?"
        body="Write to our team in Honiara if your class or student group wants to discuss this problem before submitting an application."
        buttonLabel="Get in contact"
        href={`/contact?type=university&from=university-${encodeURIComponent(project.slug)}`}
        onNavigate={onNavigate}
      />
    </>
  );
}

export function UniversityApplyPage({ onNavigate }) {
  const content = usePublicContent();
  const initialProject = useMemo(() => {
    return new URLSearchParams(window.location.search).get('project') || '';
  }, []);

  const mountedAtRef = useRef(Date.now());
  const retryKeyRef = useRef(createRetryKey());
  const errorSummaryRef = useRef(null);
  const successRef = useRef(null);

  const [board, setBoard] = useState({
    loading: true,
    intakeAvailable: false,
    sampleMode: false,
    projects: [],
  });

  const [values, setValues] = useState({
    project_id: initialProject,
    team_name: '',
    university_program: '',
    lead_name: '',
    lead_email: '',
    team_members: '',
    advisor_course: '',
    approach: '',
    experience: '',
    timeline: '',
    funding_request: '',
    local_fit: '',
    consent_contact: false,
    newsletter_opt_in: false,
    website_url: '',
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState('idle'); // 'idle' | 'success' | 'error'
  const [submitMessage, setSubmitMessage] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/public/university/projects', { signal: controller.signal, cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((result) => {
        if (!controller.signal.aborted && result) {
          const openProjects = Array.isArray(result.projects)
            ? result.projects.filter((item) => item.status === 'open')
            : [];
          setBoard({
            loading: false,
            intakeAvailable: Boolean(result.intakeAvailable),
            sampleMode: Boolean(result.sampleMode),
            projects: openProjects,
          });
          if (initialProject && openProjects.some((item) => item.slug === initialProject)) {
            setValues((prev) => ({ ...prev, project_id: initialProject }));
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setBoard({ loading: false, intakeAvailable: false, sampleMode: false, projects: [] });
        }
      });
    return () => controller.abort();
  }, [initialProject]);

  const validateClient = (current) => {
    const next = {};
    if (!current.project_id) next.project_id = 'Choose a project to apply for.';
    if (!current.team_name.trim()) next.team_name = 'Enter your team name.';
    if (!current.university_program.trim()) next.university_program = 'Enter your university and program.';
    if (!current.lead_name.trim()) next.lead_name = 'Enter the team lead name.';
    if (!current.lead_email.trim()) {
      next.lead_email = 'Enter the team lead email address.';
    } else if (!isValidEmail(current.lead_email)) {
      next.lead_email = 'Enter a valid email address (for example, name@university.edu).';
    }
    if (!current.team_members.trim()) next.team_members = 'List the other team members and their roles.';
    if (!current.approach.trim()) next.approach = 'Describe your approach briefly.';
    if (!current.timeline.trim()) next.timeline = 'Provide your proposed timeline and milestones.';
    if (!current.funding_request.trim()) {
      next.funding_request = 'Explain the funding you are requesting and what it covers.';
    }
    if (!current.local_fit.trim()) {
      next.local_fit = 'Explain how your solution works on a cheap phone with little data.';
    }
    if (!current.consent_contact) {
      next.consent_contact = `Confirm that ${ORG_SHORT_NAME} may contact your team about this application.`;
    }
    return next;
  };

  const handleChange = (field) => (event) => {
    const nextValue = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitMessage('');

    const validationErrors = validateClient(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setSubmitting(true);
    setSubmitState('idle');
    try {
      const response = await fetch(
        `/api/public/university/projects/${encodeURIComponent(values.project_id)}/applications`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': retryKeyRef.current,
          },
          body: JSON.stringify({
            ...values,
            form_started_at: mountedAtRef.current,
          }),
        }
      );

      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After');
        setSubmitState('error');
        setSubmitMessage(
          retryAfter
            ? `Too many recent submissions. Your entries are still here—please wait about ${retryAfter} seconds and try again.`
            : 'Too many recent submissions. Your entries are still here—please wait a minute and try again.'
        );
        return;
      }

      if (response.status === 400) {
        const payload = await response.json().catch(() => ({}));
        if (payload.fieldErrors && Object.keys(payload.fieldErrors).length > 0) {
          setErrors(payload.fieldErrors);
          window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
        } else {
          setSubmitState('error');
          setSubmitMessage('Please check the highlighted fields and try again.');
        }
        return;
      }

      if (response.status === 404) {
        setSubmitState('error');
        setSubmitMessage(
          'This project is not currently accepting applications (sample projects and closed projects do not accept live submissions).'
        );
        return;
      }

      if (!response.ok) {
        setSubmitState('error');
        setSubmitMessage(
          'Online applications are currently unavailable while database intake is being connected. Your entries are still here—please check back later or use our contact page.'
        );
        return;
      }

      retryKeyRef.current = createRetryKey();
      setSubmitState('success');
      window.requestAnimationFrame(() => successRef.current?.focus());
    } catch {
      setSubmitState('error');
      setSubmitMessage(
        'We could not connect right now. Your entries are still here—please try again in a moment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const errorEntries = Object.entries(errors).filter(([, msg]) => Boolean(msg));
  const fundingRange = content('university.university-intro.funding-range').trim();
  const globalDeadline = content('university.university-intro.deadline').trim();
  const responseTime = content('university.university-intro.response-time').trim();
  const banner = resolveBannerProps(content, 'university', {
    image: 'graphic:solomon-archipelago',
    focal: 'center 50%',
    scrim: 'soft',
  });
  const applyMetaParts = [];
  if (fundingRange) applyMetaParts.push(<span key="f">Funding range: <strong>{fundingRange}</strong></span>);
  if (globalDeadline) applyMetaParts.push(<span key="d">Deadline: <strong>{globalDeadline}</strong></span>);

  return (
    <>
      <PageBanner
        copyFields={{ eyebrow: 'university.university-intro.1' }}
        headingId="university-apply-heading"
        eyebrow={content('university.university-intro.1')}
        title="Apply as a student team"
        subtitle="Tell us which problem your team wants to work on, who is on the team, and how your solution will hold up on a low-cost phone with little data."
        meta={
          applyMetaParts.length > 0 ? (
            <>
              {applyMetaParts[0]}
              {applyMetaParts[1] && <> · {applyMetaParts[1]}</>}
            </>
          ) : null
        }
        backLink={
          <a
            className="src-link"
            href="/university-projects"
            onClick={(e) => onNavigate(e, '/university-projects')}
          >
            ← Back to University Project Board
          </a>
        }
        {...banner}
        compact
      />

      <section className="src-band src-band--cream" aria-label="Student team application form">
        <div className="src-container src-contact-wrap">
          <p className="src-muted" style={{ marginTop: 0, marginBottom: 'var(--space-3)' }}>
            Applications are reviewed by our Honiara and partner review team using a shared rubric before funding milestones are agreed.
          </p>

        <div>
          {submitState === 'success' ? (
            <div
              ref={successRef}
              tabIndex={-1}
              className="src-card src-success-panel"
              role="status"
              aria-live="polite"
            >
              <p className="src-eyebrow">Application received</p>
              <h2>Thank you, {values.team_name}.</h2>
              <p>
                Your application has been saved and routed to our reviewers. Someone from the Solomon Rise &amp; Care Association team will follow up at{' '}
                <strong>{values.lead_email}</strong>.
              </p>
              {responseTime && (
                <p className="src-small src-muted">
                  Expected review window: {responseTime}.
                </p>
              )}
              <div className="src-actions">
                <a
                  className="src-btn src-btn--primary"
                  href="/university-projects"
                  onClick={(e) => onNavigate(e, '/university-projects')}
                >
                  Return to project board
                </a>
              </div>
            </div>
          ) : (
            <div className="src-card">
              {!board.loading && !board.intakeAvailable && (
                <div className="src-sample-banner" role="status">
                  <strong>Online intake is not yet connected on this server.</strong> You can review every field below, and submitting will return an honest unavailable notice until PostgreSQL university intake and rate limiting are enabled.
                </div>
              )}

              <form className="src-form" onSubmit={handleSubmit} noValidate>
                {errorEntries.length > 0 && (
                  <div
                    ref={errorSummaryRef}
                    tabIndex={-1}
                    className="src-error-summary"
                    role="alert"
                    aria-live="assertive"
                  >
                    <h2>
                      Please check {errorEntries.length} item{errorEntries.length === 1 ? '' : 's'} below:
                    </h2>
                    <ul>
                      {errorEntries.map(([field, message]) => (
                        <li key={field}>
                          {field === 'form' ? (
                            message
                          ) : (
                            <a href={`#apply-${field}`}>{message}</a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {submitState === 'error' && submitMessage && (
                  <div className="src-error-summary" role="alert" aria-live="polite">
                    <h2>Could not submit application</h2>
                    <p style={{ margin: 0 }}>{submitMessage}</p>
                  </div>
                )}

                <div className="src-honeypot" aria-hidden="true">
                  <label htmlFor="apply-website_url">Leave this field empty</label>
                  <input
                    id="apply-website_url"
                    name="website_url"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={values.website_url}
                    onChange={handleChange('website_url')}
                  />
                </div>

                {/* 1. Project applying for */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-project_id">Project applying for</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <select
                    id="apply-project_id"
                    name="project_id"
                    className="src-select"
                    required
                    value={values.project_id}
                    onChange={handleChange('project_id')}
                    aria-invalid={Boolean(errors.project_id)}
                    aria-describedby={errors.project_id ? 'error-project_id' : undefined}
                  >
                    <option value="">Select an open project</option>
                    {board.projects.map((project) => (
                      <option key={project.slug} value={project.slug}>
                        {project.title}
                        {project.isSample ? ' (Sample project)' : ''}
                      </option>
                    ))}
                  </select>
                  {errors.project_id && (
                    <p id="error-project_id" className="src-field-error">
                      {errors.project_id}
                    </p>
                  )}
                </div>

                {/* 2. Team name */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-team_name">Team name</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <input
                    id="apply-team_name"
                    name="team_name"
                    type="text"
                    className="src-input"
                    maxLength={150}
                    required
                    value={values.team_name}
                    onChange={handleChange('team_name')}
                    aria-invalid={Boolean(errors.team_name)}
                    aria-describedby={errors.team_name ? 'error-team_name' : undefined}
                  />
                  {errors.team_name && (
                    <p id="error-team_name" className="src-field-error">
                      {errors.team_name}
                    </p>
                  )}
                </div>

                {/* 3. University and program */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-university_program">University and program</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <input
                    id="apply-university_program"
                    name="university_program"
                    type="text"
                    className="src-input"
                    maxLength={200}
                    required
                    value={values.university_program}
                    onChange={handleChange('university_program')}
                    aria-invalid={Boolean(errors.university_program)}
                    aria-describedby={errors.university_program ? 'error-university_program' : undefined}
                  />
                  {errors.university_program && (
                    <p id="error-university_program" className="src-field-error">
                      {errors.university_program}
                    </p>
                  )}
                </div>

                {/* 4. Team lead name */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-lead_name">Team lead name</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <input
                    id="apply-lead_name"
                    name="lead_name"
                    type="text"
                    className="src-input"
                    autoComplete="name"
                    maxLength={150}
                    required
                    value={values.lead_name}
                    onChange={handleChange('lead_name')}
                    aria-invalid={Boolean(errors.lead_name)}
                    aria-describedby={errors.lead_name ? 'error-lead_name' : undefined}
                  />
                  {errors.lead_name && (
                    <p id="error-lead_name" className="src-field-error">
                      {errors.lead_name}
                    </p>
                  )}
                </div>

                {/* 5. Team lead email */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-lead_email">Team lead email</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <input
                    id="apply-lead_email"
                    name="lead_email"
                    type="email"
                    inputMode="email"
                    className="src-input"
                    autoComplete="email"
                    maxLength={254}
                    required
                    value={values.lead_email}
                    onChange={handleChange('lead_email')}
                    aria-invalid={Boolean(errors.lead_email)}
                    aria-describedby={errors.lead_email ? 'error-lead_email' : undefined}
                  />
                  {errors.lead_email && (
                    <p id="error-lead_email" className="src-field-error">
                      {errors.lead_email}
                    </p>
                  )}
                </div>

                {/* 6. Other team members */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-team_members">Other team members (names and roles)</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <textarea
                    id="apply-team_members"
                    name="team_members"
                    className="src-textarea"
                    rows={3}
                    maxLength={2000}
                    placeholder="One per line, e.g. Tolu M. - Android developer"
                    required
                    value={values.team_members}
                    onChange={handleChange('team_members')}
                    aria-invalid={Boolean(errors.team_members)}
                    aria-describedby={errors.team_members ? 'error-team_members' : undefined}
                  />
                  {errors.team_members && (
                    <p id="error-team_members" className="src-field-error">
                      {errors.team_members}
                    </p>
                  )}
                </div>

                {/* 7. Faculty advisor or course */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-advisor_course">Faculty advisor or course (if any)</label>
                    <span className="src-optional-tag">Optional</span>
                  </div>
                  <input
                    id="apply-advisor_course"
                    name="advisor_course"
                    type="text"
                    className="src-input"
                    maxLength={200}
                    value={values.advisor_course}
                    onChange={handleChange('advisor_course')}
                  />
                </div>

                {/* 8. Your approach */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-approach">Your approach (short)</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <textarea
                    id="apply-approach"
                    name="approach"
                    className="src-textarea"
                    rows={4}
                    maxLength={4000}
                    required
                    value={values.approach}
                    onChange={handleChange('approach')}
                    aria-invalid={Boolean(errors.approach)}
                    aria-describedby={errors.approach ? 'error-approach' : undefined}
                  />
                  {errors.approach && (
                    <p id="error-approach" className="src-field-error">
                      {errors.approach}
                    </p>
                  )}
                </div>

                {/* 9. Relevant experience */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-experience">Relevant experience</label>
                    <span className="src-optional-tag">Optional</span>
                  </div>
                  <textarea
                    id="apply-experience"
                    name="experience"
                    className="src-textarea"
                    rows={3}
                    maxLength={2000}
                    value={values.experience}
                    onChange={handleChange('experience')}
                  />
                </div>

                {/* 10. Proposed timeline and milestones */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-timeline">Proposed timeline and milestones</label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <textarea
                    id="apply-timeline"
                    name="timeline"
                    className="src-textarea"
                    rows={3}
                    maxLength={2000}
                    required
                    value={values.timeline}
                    onChange={handleChange('timeline')}
                    aria-invalid={Boolean(errors.timeline)}
                    aria-describedby={errors.timeline ? 'error-timeline' : undefined}
                  />
                  {errors.timeline && (
                    <p id="error-timeline" className="src-field-error">
                      {errors.timeline}
                    </p>
                  )}
                </div>

                {/* 11. Funding request */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-funding_request">
                      Funding you’re requesting and what it covers
                    </label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <textarea
                    id="apply-funding_request"
                    name="funding_request"
                    className="src-textarea"
                    rows={3}
                    maxLength={1500}
                    required
                    value={values.funding_request}
                    onChange={handleChange('funding_request')}
                    aria-invalid={Boolean(errors.funding_request)}
                    aria-describedby={errors.funding_request ? 'error-funding_request' : undefined}
                  />
                  {errors.funding_request && (
                    <p id="error-funding_request" className="src-field-error">
                      {errors.funding_request}
                    </p>
                  )}
                </div>

                {/* 12. Local fit */}
                <div className="src-field">
                  <div className="src-field__label-row">
                    <label htmlFor="apply-local_fit">
                      How your solution works on a cheap phone with little data
                    </label>
                    <span className="src-required-tag">Required</span>
                  </div>
                  <textarea
                    id="apply-local_fit"
                    name="local_fit"
                    className="src-textarea"
                    rows={3}
                    maxLength={2000}
                    required
                    value={values.local_fit}
                    onChange={handleChange('local_fit')}
                    aria-invalid={Boolean(errors.local_fit)}
                    aria-describedby={errors.local_fit ? 'error-local_fit' : undefined}
                  />
                  {errors.local_fit && (
                    <p id="error-local_fit" className="src-field-error">
                      {errors.local_fit}
                    </p>
                  )}
                </div>

                {/* 13. Consent to be contacted */}
                <div className="src-field">
                  <label className="src-check">
                    <input
                      id="apply-consent_contact"
                      type="checkbox"
                      name="consent_contact"
                      required
                      checked={values.consent_contact}
                      onChange={handleChange('consent_contact')}
                      aria-invalid={Boolean(errors.consent_contact)}
                      aria-describedby={errors.consent_contact ? 'error-consent_contact' : undefined}
                    />
                    <span>
                      I consent to Solomon Rise &amp; Care Association contacting our team regarding this application.{' '}
                      <span className="src-required-tag">(Required)</span>
                    </span>
                  </label>
                  {errors.consent_contact && (
                    <p id="error-consent_contact" className="src-field-error">
                      {errors.consent_contact}
                    </p>
                  )}
                </div>

                {/* 14. Newsletter opt-in */}
                <div className="src-field">
                  <label className="src-check">
                    <input
                      id="apply-newsletter_opt_in"
                      type="checkbox"
                      name="newsletter_opt_in"
                      checked={values.newsletter_opt_in}
                      onChange={handleChange('newsletter_opt_in')}
                    />
                    <span>
                      Send me occasional updates from Solomon Rise &amp; Care Association{' '}
                      <span className="src-optional-tag">(Optional)</span>
                    </span>
                  </label>
                </div>

                <p className="src-small src-muted" style={{ margin: 0 }}>
                  {ORG_SHORT_NAME} staff reviewers will read your application and contact details. Please leave out sensitive personal data.
                </p>

                <div className="src-actions">
                  <button type="submit" className="src-btn src-btn--primary" disabled={submitting}>
                    {submitting ? 'Submitting…' : 'Submit application'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
      </section>
    </>
  );
}
