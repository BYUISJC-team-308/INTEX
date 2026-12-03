import { PageCopy, usePublicContent } from './PublicContent.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { API_ENDPOINT } from './config.js';
import { PageBanner, resolveBannerProps } from './PageBanner.jsx';

const INQUIRY_TYPES = [
  { value: 'donor', label: 'Individual supporter' },
  { value: 'funder', label: 'Foundation or institutional funder' },
  { value: 'university', label: 'University or student group' },
  { value: 'business', label: 'Business or organization' },
  { value: 'volunteer_mentor', label: 'Volunteer or mentor' },
  { value: 'other', label: 'Other' },
];

const US_STATES = [
  'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut',
  'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois',
  'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts',
  'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada',
  'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota',
  'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina',
  'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington',
  'West Virginia', 'Wisconsin', 'Wyoming',
];

const PILLAR_OPTIONS = [
  { value: 'education', label: 'Education' },
  { value: 'water_shelter', label: 'Clean water & shelter' },
  { value: 'jobs', label: 'Job creation' },
  { value: 'not_sure', label: 'Not sure yet' },
];

const SUPPORT_OPTIONS = [
  { value: 'funding', label: 'Funding or grants discussion' },
  { value: 'student_projects', label: 'Student projects' },
  { value: 'mentoring', label: 'Mentoring' },
  { value: 'expertise', label: 'Professional expertise' },
  { value: 'in_kind', label: 'In-kind resources' },
];

// Neutral funding-scope options for prospective institutional funders and individual supporters.
const FUNDING_RANGE_OPTIONS = [
  { value: 'under_1k', label: 'Under $1,000' },
  { value: '1k_5k', label: '$1,000 to $5,000' },
  { value: '5k_25k', label: '$5,000 to $25,000' },
  { value: '25k_plus', label: '$25,000 or more' },
  { value: 'exploring', label: 'Still exploring' },
];

const ORG_REQUIRED_TYPES = new Set(['funder', 'university', 'business']);
const FUNDING_RANGE_TYPES = new Set(['donor', 'funder']);

function readInitialQueryParams() {
  const params = new URLSearchParams(window.location.search);
  const rawType = params.get('type') || '';
  const validType = INQUIRY_TYPES.some((item) => item.value === rawType) ? rawType : '';

  const rawPillar = params.get('pillar') || '';
  const validPillar = PILLAR_OPTIONS.some((item) => item.value === rawPillar) ? [rawPillar] : [];

  const fromParam = params.get('from');
  let sourcePage = 'contact';
  if (fromParam) {
    sourcePage = fromParam;
  } else if (document.referrer) {
    try {
      const refUrl = new URL(document.referrer);
      sourcePage = refUrl.pathname || 'contact';
    } catch {
      sourcePage = 'contact';
    }
  }

  return {
    inquiry_type: validType,
    pillars: validPillar,
    source_page: sourcePage,
    simulateError: params.get('simulate') === 'error',
  };
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function ContactPage({ onNavigate }) {
  const content = usePublicContent();
  const initialRef = useRef(null);
  if (!initialRef.current) {
    initialRef.current = readInitialQueryParams();
  }

  const mountedAtRef = useRef(Date.now());
  const retryRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const successRef = useRef(null);

  const [values, setValues] = useState(() => ({
    inquiry_type: initialRef.current.inquiry_type,
    name: '',
    email: '',
    phone: '',
    organization_name: '',
    organization_role: '',
    country_state: '',
    country_other: '',
    pillars: initialRef.current.pillars,
    support_types: [],
    giving_range: '',
    university_program: '',
    message: '',
    newsletter_opt_in: false,
    consent_contact: false,
    ai_use_consent: false,
    source_page: initialRef.current.source_page,
    website_url: '', // Honeypot field — must stay empty
  }));

  const [errors, setErrors] = useState({});
  const [intakeAvailable, setIntakeAvailable] = useState(false);
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState('idle'); // 'idle' | 'success' | 'error'
  const [submitErrorMessage, setSubmitErrorMessage] = useState('');
  const [submittedSummary, setSubmittedSummary] = useState(null);

  const showOrgField = ORG_REQUIRED_TYPES.has(values.inquiry_type);
  const showFundingRange = FUNDING_RANGE_TYPES.has(values.inquiry_type);
  const showUniversityField = values.inquiry_type === 'university';
  const showOtherCountry = values.country_state === 'Other country';

  useEffect(() => {
    if (window.location.pathname.startsWith('/admin/')) return;
    const controller = new AbortController();
    fetch(API_ENDPOINT + '/status', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((status) => { if (!controller.signal.aborted) setIntakeAvailable(status?.available === true); })
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const validateAll = (currentValues) => {
    const nextErrors = {};
    const needsOrg = ORG_REQUIRED_TYPES.has(currentValues.inquiry_type);
    const needsRange = FUNDING_RANGE_TYPES.has(currentValues.inquiry_type);
    const needsUni = currentValues.inquiry_type === 'university';
    const needsOtherCountry = currentValues.country_state === 'Other country';

    if (!currentValues.inquiry_type) {
      nextErrors.inquiry_type = 'Please select an inquiry type.';
    }
    if (!currentValues.name.trim()) {
      nextErrors.name = 'Please enter your name.';
    }
    if (!currentValues.email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!isValidEmail(currentValues.email)) {
      nextErrors.email = 'Please enter a valid email address (for example, name@example.org).';
    }
    if (needsOrg && !currentValues.organization_name.trim()) {
      nextErrors.organization_name = 'Please enter your organization or university.';
    }
    if (!currentValues.country_state) {
      nextErrors.country_state = 'Please select your state or choose "Other country".';
    }
    if (needsOtherCountry && !currentValues.country_other.trim()) {
      nextErrors.country_other = 'Please enter your country.';
    }
    if (currentValues.pillars.length === 0) {
      nextErrors.pillars = 'Please choose at least one area of interest.';
    }
    if (currentValues.support_types.length === 0) {
      nextErrors.support_types = 'Please select at least one way you hope to connect.';
    }
    if (needsRange && !currentValues.giving_range) {
      nextErrors.giving_range = 'Please select an approximate funding scope.';
    }
    if (needsUni && !currentValues.university_program.trim()) {
      nextErrors.university_program = 'Please enter your university program.';
    }
    if (!currentValues.message.trim()) {
      nextErrors.message = 'Please share a brief message so our team knows how to help.';
    }
    if (!currentValues.consent_contact) {
      nextErrors.consent_contact = 'Please confirm that our team may contact you regarding your inquiry.';
    }

    return nextErrors;
  };

  const handleChange = (field) => (event) => {
    const { type, value, checked } = event.target;
    const nextValue = type === 'checkbox' ? checked : value;
    setValues((prev) => {
      const updated = { ...prev, [field]: nextValue };
      if (touched[field]) {
        const nextErrors = validateAll(updated);
        setErrors((prevErr) => ({ ...prevErr, [field]: nextErrors[field] }));
      }
      return updated;
    });
  };

  const handleGroupToggle = (field, optionValue) => () => {
    setValues((prev) => {
      const exists = prev[field].includes(optionValue);
      const nextList = exists
        ? prev[field].filter((item) => item !== optionValue)
        : [...prev[field], optionValue];
      const updated = { ...prev, [field]: nextList };
      if (touched[field]) {
        const nextErrors = validateAll(updated);
        setErrors((prevErr) => ({ ...prevErr, [field]: nextErrors[field] }));
      }
      return updated;
    });
  };

  const handleBlur = (field) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const nextErrors = validateAll(values);
    setErrors((prev) => ({ ...prev, [field]: nextErrors[field] }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!intakeAvailable || submitting) return;
    setSubmitErrorMessage('');

    // Basic client-side spam protection stub: honeypot + minimum human interaction time.
    // Real rate limiting, CSRF, and server-side verification belong in the Express API.
    const elapsedMs = Date.now() - mountedAtRef.current;
    if (values.website_url.trim() !== '' || elapsedMs < 1500) {
      setSubmitState('error');
      setSubmitErrorMessage('Please pause a moment and try submitting your message again.');
      return;
    }

    const validationErrors = validateAll(values);
    const allTouched = Object.keys(values).reduce((acc, key) => ({ ...acc, [key]: true }), {});
    setTouched(allTouched);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    const formData = new FormData(event.currentTarget);
    const payload = {
      inquiry_type: String(formData.get('inquiry_type') || ''),
      name: String(formData.get('name') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      phone: String(formData.get('phone') || '').trim() || null,
      organization_name: showOrgField ? values.organization_name.trim() : null,
      organization_role: showOrgField ? values.organization_role.trim() : null,
      country: showOtherCountry ? values.country_other.trim() : 'United States',
      state_province: showOtherCountry ? null : values.country_state,
      pillars: formData.getAll('pillars').map(String),
      support_types: formData.getAll('support_types').map(String),
      giving_range: showFundingRange ? String(formData.get('giving_range') || '') : null,
      university_program: showUniversityField
        ? String(formData.get('university_program') || '').trim()
        : null,
      message: String(formData.get('message') || '').trim(),
      newsletter_opt_in: Boolean(formData.get('newsletter_opt_in')),
      consent_contact: Boolean(formData.get('consent_contact')),
      ai_use_consent: Boolean(formData.get('ai_use_consent')),
      source_page: String(formData.get('source_page') || 'contact'),
      website_url: values.website_url,
    };

    const body = JSON.stringify(payload);
    if (retryRef.current?.body !== body) retryRef.current = { body, key: crypto.randomUUID() };
    setSubmitting(true);
    try {
      const response = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': retryRef.current.key },
        body,
      });
      if (!response.ok || (await response.json()).received !== true) throw new Error('Submission failed');
      retryRef.current = null;

      setSubmittedSummary({
        name: payload.name,
        email: payload.email,
        inquiryLabel:
          INQUIRY_TYPES.find((item) => item.value === payload.inquiry_type)?.label ||
          payload.inquiry_type,
      });
      setSubmitState('success');
      window.requestAnimationFrame(() => successRef.current?.focus());
    } catch {
      setSubmitState('error');
      setSubmitErrorMessage(
        'We could not confirm that your message was received. Your details are still here. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectInquiryPath = (event, typeValue) => {
    event.preventDefault();
    const nextUrl = `/contact?type=${encodeURIComponent(typeValue)}&from=get-involved`;
    window.history.replaceState(null, '', nextUrl);
    setValues((prev) => ({
      ...prev,
      inquiry_type: typeValue,
      source_page: 'get-involved',
    }));
    const field = document.getElementById('field-inquiry_type');
    if (field) {
      field.scrollIntoView({ behavior: 'smooth', block: 'center' });
      field.focus();
    }
  };

  const errorEntries = Object.entries(errors).filter(([, message]) => Boolean(message));
  const namedContact = content("contact.contact.named-contact").trim();
  const banner = resolveBannerProps(content, 'contact', {
    image: 'graphic:brand-watermark',
    focal: 'center 50%',
    scrim: 'soft',
  });

  return (
    <>
      <PageBanner
        copyFields={{ eyebrow: 'contact.contact.1', title: 'contact.contact.2', subtitle: 'contact.contact.3' }}
        headingId="contact-heading"
        eyebrow={content("contact.contact.1")}
        title={content("contact.contact.2")}
        subtitle={content("contact.contact.3")}
        {...banner}
      />

      {/* Lightweight Get Involved paths (donors/supporters, universities, businesses) */}
      <section className="src-band src-band--cream src-band--tight" aria-labelledby="get-involved-paths-heading">
        <div className="src-container">
          <h2 id="get-involved-paths-heading" className="src-sr-only"><PageCopy fieldId="contact.paths.heading" /></h2>
          <div className="src-paths-row">
            <div className="src-path-item">
              <h3><PageCopy fieldId="contact.paths.donor-title" /></h3>
              <p className="src-muted src-small"><PageCopy fieldId="contact.paths.donor-body" /></p>
              <a
                className="src-link"
                href="/contact?type=donor&from=get-involved"
                onClick={(e) => selectInquiryPath(e, 'donor')}
              >
                <PageCopy fieldId="contact.paths.donor-cta" /> →
              </a>
            </div>

            <div className="src-path-item">
              <h3><PageCopy fieldId="contact.paths.university-title" /></h3>
              <p className="src-muted src-small"><PageCopy fieldId="contact.paths.university-body" /></p>
              <div className="src-path-item__links">
                <a
                  className="src-link"
                  href="/university-projects"
                  onClick={(e) => onNavigate(e, '/university-projects')}
                >
                  <PageCopy fieldId="contact.paths.university-cta" /> →
                </a>
                <a
                  className="src-link"
                  href="/contact?type=university&from=get-involved"
                  onClick={(e) => selectInquiryPath(e, 'university')}
                >
                  Ask a question →
                </a>
              </div>
            </div>

            <div className="src-path-item">
              <h3><PageCopy fieldId="contact.paths.business-title" /></h3>
              <p className="src-muted src-small"><PageCopy fieldId="contact.paths.business-body" /></p>
              <a
                className="src-link"
                href="/contact?type=business&from=get-involved"
                onClick={(e) => selectInquiryPath(e, 'business')}
              >
                <PageCopy fieldId="contact.paths.business-cta" /> →
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="src-band src-band--cream src-band--ruled" aria-label="Contact form">
        <div className="src-container src-contact-grid">
          {/* Left column: warm intro & context matching live intake status */}
          <div className="src-prose">
            <p><PageCopy fieldId={intakeAvailable ? 'contact.contact.4' : 'contact.contact.6'} /></p>
            {namedContact && <p data-preview-field="contact.contact.named-contact"><strong>Team contact:</strong> {namedContact}</p>}
            <p className="src-small src-muted">
              Read how we handle messages on our{' '}
              <a
                className="src-link"
                href="/privacy"
                onClick={(e) => onNavigate(e, '/privacy')}
              >
                privacy policy
              </a>.
            </p>
          </div>

          {/* Right column: inquiry form or confirmation state */}
          <div>
            {!intakeAvailable ? (
              <div className="src-card" role="status">
                <h2><PageCopy fieldId="contact.contact.5" /></h2>
                <p><PageCopy fieldId="contact.contact.6" /></p>
              </div>
            ) : submitState === 'success' && submittedSummary ? (
              <div
                ref={successRef}
                tabIndex={-1}
                className="src-card src-success-panel"
                role="status"
                aria-live="polite"
              >
                <p className="src-eyebrow">Message received</p>
                <h2>Thank you, {submittedSummary.name}.</h2>
                <p>
                  We received your <strong>{submittedSummary.inquiryLabel}</strong> inquiry and will
                  reply to <strong>{submittedSummary.email}</strong>.
                </p>
                <p className="src-muted">
                  A member of the Solomon Rise &amp; Care Association team reviews every note
                  personally. Thank you for taking time to learn about our work in the Solomon
                  Islands.
                </p>
                <div className="src-actions">
                  <a
                    className="src-btn src-btn--primary"
                    href="/"
                    onClick={(e) => onNavigate(e, '/')}
                  >
                    Return home
                  </a>
                  <button
                    type="button"
                    className="src-btn src-btn--quiet"
                    onClick={() => {
                      setSubmitState('idle');
                      setValues((prev) => ({
                        ...prev,
                        message: '',
                        consent_contact: false,
                        ai_use_consent: false,
                      }));
                      setErrors({});
                      setTouched({});
                    }}
                  >
                    Send another message
                  </button>
                </div>
              </div>
            ) : (
              <div className="src-card">
                <form className="src-form" onSubmit={handleSubmit} noValidate>
                  {errorEntries.length > 0 && (
                    <div
                      ref={errorSummaryRef}
                      tabIndex={-1}
                      className="src-error-summary"
                      role="alert"
                      aria-live="assertive"
                    >
                      <h2>Please check {errorEntries.length} item{errorEntries.length === 1 ? '' : 's'} below:</h2>
                      <ul>
                        {errorEntries.map(([field, message]) => (
                          <li key={field}>
                            <a href={`#field-${field}`}>{message}</a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {submitState === 'error' && submitErrorMessage && (
                    <div className="src-error-summary" role="alert" aria-live="polite">
                      <h2>Could not send message</h2>
                      <p style={{ margin: 0 }}>{submitErrorMessage}</p>
                    </div>
                  )}

                  {/* Visually hidden honeypot field — stays empty for human visitors */}
                  <div className="src-honeypot" aria-hidden="true">
                    <label htmlFor="field-website_url">Leave this field empty</label>
                    <input
                      id="field-website_url"
                      name="website_url"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={values.website_url}
                      onChange={handleChange('website_url')}
                    />
                  </div>

                  <input type="hidden" name="source_page" value={values.source_page} />

                  {/* 1. Inquiry type */}
                  <div className="src-field">
                    <div className="src-field__label-row">
                      <label htmlFor="field-inquiry_type">How are you reaching out?</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <select
                      id="field-inquiry_type"
                      name="inquiry_type"
                      className="src-select"
                      required
                      value={values.inquiry_type}
                      onChange={handleChange('inquiry_type')}
                      onBlur={handleBlur('inquiry_type')}
                      aria-invalid={Boolean(errors.inquiry_type)}
                      aria-describedby={errors.inquiry_type ? 'error-inquiry_type' : undefined}
                    >
                      <option value="">Select an inquiry type</option>
                      {INQUIRY_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {errors.inquiry_type && (
                      <p id="error-inquiry_type" className="src-field-error">
                        {errors.inquiry_type}
                      </p>
                    )}
                  </div>

                  {/* 2. Name */}
                  <div className="src-field">
                    <div className="src-field__label-row">
                      <label htmlFor="field-name">Full name</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <input
                      id="field-name"
                      name="name"
                      maxLength={120}
                      type="text"
                      className="src-input"
                      autoComplete="name"
                      required
                      value={values.name}
                      onChange={handleChange('name')}
                      onBlur={handleBlur('name')}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? 'error-name' : undefined}
                    />
                    {errors.name && (
                      <p id="error-name" className="src-field-error">
                        {errors.name}
                      </p>
                    )}
                  </div>

                  {/* 3. Email */}
                  <div className="src-field">
                    <div className="src-field__label-row">
                      <label htmlFor="field-email">Email address</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <input
                      id="field-email"
                      name="email"
                      maxLength={254}
                      type="email"
                      inputMode="email"
                      className="src-input"
                      autoComplete="email"
                      required
                      value={values.email}
                      onChange={handleChange('email')}
                      onBlur={handleBlur('email')}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'error-email' : undefined}
                    />
                    {errors.email && (
                      <p id="error-email" className="src-field-error">
                        {errors.email}
                      </p>
                    )}
                  </div>

                  {/* 4. Phone (optional) */}
                  <div className="src-field">
                    <div className="src-field__label-row">
                      <label htmlFor="field-phone">Phone number</label>
                      <span className="src-optional-tag">Optional</span>
                    </div>
                    <input
                      id="field-phone"
                      name="phone"
                      maxLength={30}
                      type="tel"
                      inputMode="tel"
                      className="src-input"
                      autoComplete="tel"
                      value={values.phone}
                      onChange={handleChange('phone')}
                    />
                  </div>

                  {/* 5. Organization and role (conditional) */}
                  <div
                    className="src-field"
                    hidden={!showOrgField}
                    aria-hidden={!showOrgField || undefined}
                  >
                    <div className="src-field__label-row">
                      <label htmlFor="field-organization_name">Organization or university</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <input
                      id="field-organization_name"
                      name="organization_name"
                      type="text"
                      className="src-input"
                      autoComplete="organization"
                      disabled={!showOrgField}
                      required={showOrgField}
                      maxLength={150}
                      value={values.organization_name}
                      onChange={handleChange('organization_name')}
                      onBlur={handleBlur('organization_name')}
                      aria-invalid={Boolean(errors.organization_name)}
                      aria-describedby={errors.organization_name ? 'error-organization_name' : undefined}
                    />
                    {errors.organization_name && (
                      <p id="error-organization_name" className="src-field-error">
                        {errors.organization_name}
                      </p>
                    )}
                    <label htmlFor="field-organization_role">Role at organization (optional)</label>
                    <input id="field-organization_role" name="organization_role" type="text"
                      className="src-input" autoComplete="organization-title" disabled={!showOrgField}
                      maxLength={120}
                      value={values.organization_role}
                      onChange={handleChange('organization_role')}
                    />
                  </div>

                  {/* 10. University and program (conditional) */}
                  <div
                    className="src-field"
                    hidden={!showUniversityField}
                    aria-hidden={!showUniversityField || undefined}
                  >
                    <div className="src-field__label-row">
                      <label htmlFor="field-university_program">University program</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <input
                      id="field-university_program"
                      name="university_program"
                      maxLength={150}
                      type="text"
                      className="src-input"
                      disabled={!showUniversityField}
                      required={showUniversityField}
                      value={values.university_program}
                      onChange={handleChange('university_program')}
                      onBlur={handleBlur('university_program')}
                      aria-invalid={Boolean(errors.university_program)}
                      aria-describedby={
                        errors.university_program ? 'error-university_program' : undefined
                      }
                    />
                    {errors.university_program && (
                      <p id="error-university_program" className="src-field-error">
                        {errors.university_program}
                      </p>
                    )}
                  </div>

                  {/* 9. Approximate funding scope (conditional on donor / funder; DB column: giving_range) */}
                  <div
                    className="src-field"
                    hidden={!showFundingRange}
                    aria-hidden={!showFundingRange || undefined}
                  >
                    <div className="src-field__label-row">
                      <label htmlFor="field-giving_range">Approximate funding scope</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <select
                      id="field-giving_range"
                      name="giving_range"
                      className="src-select"
                      disabled={!showFundingRange}
                      required={showFundingRange}
                      value={values.giving_range}
                      onChange={handleChange('giving_range')}
                      onBlur={handleBlur('giving_range')}
                      aria-invalid={Boolean(errors.giving_range)}
                      aria-describedby={errors.giving_range ? 'error-giving_range' : undefined}
                    >
                      <option value="">Select an approximate scope</option>
                      {FUNDING_RANGE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {errors.giving_range && (
                      <p id="error-giving_range" className="src-field-error">
                        {errors.giving_range}
                      </p>
                    )}
                  </div>

                  {/* 6. Country / state */}
                  <div className="src-field">
                    <div className="src-field__label-row">
                      <label htmlFor="field-country_state">Country or US state</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <select
                      id="field-country_state"
                      name="country_state"
                      className="src-select"
                      required
                      value={values.country_state}
                      onChange={handleChange('country_state')}
                      onBlur={handleBlur('country_state')}
                      aria-invalid={Boolean(errors.country_state)}
                      aria-describedby={errors.country_state ? 'error-country_state' : undefined}
                    >
                      <option value="">Select state or other country</option>
                      <option value="Other country">Other country (outside the US)</option>
                      {US_STATES.map((stateName) => (
                        <option key={stateName} value={stateName}>
                          {stateName}
                        </option>
                      ))}
                    </select>
                    {errors.country_state && (
                      <p id="error-country_state" className="src-field-error">
                        {errors.country_state}
                      </p>
                    )}
                  </div>

                  {/* Conditional other country text input */}
                  <div
                    className="src-field"
                    hidden={!showOtherCountry}
                    aria-hidden={!showOtherCountry || undefined}
                  >
                    <div className="src-field__label-row">
                      <label htmlFor="field-country_other">Your country</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <input
                      id="field-country_other"
                      name="country_other"
                      maxLength={80}
                      type="text"
                      className="src-input"
                      autoComplete="country-name"
                      disabled={!showOtherCountry}
                      required={showOtherCountry}
                      value={values.country_other}
                      onChange={handleChange('country_other')}
                      onBlur={handleBlur('country_other')}
                      aria-invalid={Boolean(errors.country_other)}
                      aria-describedby={errors.country_other ? 'error-country_other' : undefined}
                    />
                    {errors.country_other && (
                      <p id="error-country_other" className="src-field-error">
                        {errors.country_other}
                      </p>
                    )}
                  </div>

                  {/* 7. Pillars of interest */}
                  <fieldset
                    id="field-pillars"
                    className="src-fieldset"
                    aria-invalid={Boolean(errors.pillars)}
                    aria-describedby={errors.pillars ? 'error-pillars' : undefined}
                  >
                    <legend>
                      Areas of interest <span className="src-required-tag">(Required — choose at least one)</span>
                    </legend>
                    <div className="src-check-grid">
                      {PILLAR_OPTIONS.map((option) => (
                        <label className="src-check" key={option.value}>
                          <input
                            type="checkbox"
                            name="pillars"
                            value={option.value}
                            checked={values.pillars.includes(option.value)}
                            onChange={handleGroupToggle('pillars', option.value)}
                            onBlur={handleBlur('pillars')}
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                    {errors.pillars && (
                      <p id="error-pillars" className="src-field-error">
                        {errors.pillars}
                      </p>
                    )}
                  </fieldset>

                  {/* 8. Type of support */}
                  <fieldset
                    id="field-support_types"
                    className="src-fieldset"
                    aria-invalid={Boolean(errors.support_types)}
                    aria-describedby={errors.support_types ? 'error-support_types' : undefined}
                  >
                    <legend>
                      How would you like to connect?{' '}
                      <span className="src-required-tag">(Required — choose at least one)</span>
                    </legend>
                    <div className="src-check-grid">
                      {SUPPORT_OPTIONS.map((option) => (
                        <label className="src-check" key={option.value}>
                          <input
                            type="checkbox"
                            name="support_types"
                            value={option.value}
                            checked={values.support_types.includes(option.value)}
                            onChange={handleGroupToggle('support_types', option.value)}
                            onBlur={handleBlur('support_types')}
                          />
                          <span>{option.label}</span>
                        </label>
                      ))}
                    </div>
                    {errors.support_types && (
                      <p id="error-support_types" className="src-field-error">
                        {errors.support_types}
                      </p>
                    )}
                  </fieldset>

                  {/* 11. Message */}
                  <div className="src-field">
                    <div className="src-field__label-row">
                      <label htmlFor="field-message">Message</label>
                      <span className="src-required-tag">Required</span>
                    </div>
                    <textarea
                      id="field-message"
                      name="message"
                      maxLength={4000}
                      className="src-textarea"
                      required
                      value={values.message}
                      onChange={handleChange('message')}
                      onBlur={handleBlur('message')}
                      aria-invalid={Boolean(errors.message)}
                      aria-describedby={errors.message ? 'error-message' : undefined}
                    />
                    {errors.message && (
                      <p id="error-message" className="src-field-error">
                        {errors.message}
                      </p>
                    )}
                  </div>

                  {/* 12. Newsletter opt-in */}
                  <div className="src-field">
                    <label className="src-check">
                      <input
                        id="field-newsletter_opt_in"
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

                  {/* 13. Consent to be contacted */}
                  <div className="src-field">
                    <label className="src-check">
                      <input
                        id="field-consent_contact"
                        type="checkbox"
                        name="consent_contact"
                        required
                        checked={values.consent_contact}
                        onChange={handleChange('consent_contact')}
                        onBlur={handleBlur('consent_contact')}
                        aria-invalid={Boolean(errors.consent_contact)}
                        aria-describedby={
                          errors.consent_contact ? 'error-consent_contact' : undefined
                        }
                      />
                      <span>
                        I consent to Solomon Rise &amp; Care Association contacting me in reply to
                        this message. <span className="src-required-tag">(Required)</span>
                      </span>
                    </label>
                    {errors.consent_contact && (
                      <p id="error-consent_contact" className="src-field-error">
                        {errors.consent_contact}
                      </p>
                    )}
                  </div>

                  {/* 14. Optional AI-use consent (S13) */}
                  <div className="src-field">
                    <label className="src-check">
                      <input
                        id="field-ai_use_consent"
                        type="checkbox"
                        name="ai_use_consent"
                        checked={values.ai_use_consent}
                        onChange={handleChange('ai_use_consent')}
                      />
                      <span>
                        I consent to Solomon Rise &amp; Care Association using privacy-safe category
                        labels (no personal details or message text) with AI assistance to help
                        route and draft a reply. <span className="src-muted">(Optional)</span>
                      </span>
                    </label>
                  </div>

                  <p className="src-small src-muted" style={{ margin: 0 }}>
                    We collect only the details you enter here so our team can respond to your note.
                    We do not sell or share contact details.{' '}
                    <a
                      className="src-link"
                      href="/privacy"
                      onClick={(e) => onNavigate(e, '/privacy')}
                    >
                      Read our privacy policy
                    </a>.
                  </p>

                  <div>
                    <button
                      type="submit"
                      className="src-btn src-btn--primary"
                      disabled={submitting}
                    >
                      {submitting && <span className="src-spinner" aria-hidden="true" />}
                      <span>{submitting ? 'Sending message...' : 'Send message'}</span>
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
