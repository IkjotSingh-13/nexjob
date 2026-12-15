/**
 * Post a role, in three steps, with a live preview. The salary band is
 * required: a role without one cannot be drawn on the scale.
 *
 * PostJobForm holds the form and the step number. Each step is drawn by its
 * own small component below it: RoleStep, PayStep and Review.
 */

import { useContext, useState } from 'react';
import { useNavigate } from 'react-router';
import { useBoardData } from '../lib/hooks.js';
import { facets, companyById, LEVELS } from '../lib/data.js';
import { money } from '../lib/format.js';
import { createJob } from '../lib/api.js';
import { UserContext } from '../lib/UserContext.jsx';
import { toast } from '../lib/toast.js';
import JobCard from '../components/JobCard.jsx';
import { PayScale, PayAxis } from '../components/PayScale.jsx';

const STEPS = ['The role', 'Pay and detail', 'Review'];
const CONTRACTS = ['Full-time', 'Part-time', 'Contract', 'Internship'];

const EMPTY_FORM = {
  title: '',
  discipline: '',
  level: 'Mid',
  type: 'Full-time',
  location: '',
  remote: false,
  min: '',
  max: '',
  summary: '',
  tags: '',
  responsibilities: '',
  requirements: ''
};

// Split text into a list, trim each part, and leave out the empty ones.
// splitAndTrim("React, , Go ", ",") -> ["React", "Go"]
const splitAndTrim = (text, separator) => {
  return text
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part !== '');
};

// "one\n two \n\n" -> ["one", "two"]: one item per line.
const lines = (text) => splitAndTrim(text, '\n');

// The class for step n in the progress bar: done, the current step, or still to come.
const stepState = (n, step) => {
  if (n < step) return 'is-done';
  if (n === step) return 'is-now';
  return '';
};

// Only employers get here: main.jsx wraps this page in <RequireRole role="employer">.
export default function PostJob() {
  const { user } = useContext(UserContext);
  return <PostJobForm user={user} />;
}

function PostJobForm({ user }) {
  const navigate = useNavigate();
  const { data, failed } = useBoardData();
  const [form, setForm] = useState(EMPTY_FORM);
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false); // waiting for the REST API to save the role

  // change('title', 'Designer') -> a copy of the form with the new title.
  const change = (field, value) => setForm({ ...form, [field]: value });

  const disciplines = data ? facets(data.jobs).disciplines : [];

  // The employer's company. If it is not found, a stand-in so the preview can still be drawn.
  const company = (data && companyById(data.companies, user.companyId)) || {
    id: user.companyId || 'unknown',
    name: 'Your company',
    initial: '?',
    brandBg: '#2B36C4',
    brandFg: '#FFFFFF'
  };

  // The role as it will be saved. Empty fields get a placeholder.
  const posting = {
    title: form.title.trim() || 'Untitled role',
    companyId: company.id,
    companyName: company.name,
    discipline: form.discipline || disciplines[0] || '',
    level: form.level,
    type: form.type,
    location: form.location.trim() || 'Location not set',
    remote: form.remote,
    salaryMin: Number(form.min) || 0,
    salaryMax: Number(form.max) || 0,
    summary: form.summary.trim() || 'No summary yet.',
    tags: splitAndTrim(form.tags, ','),
    responsibilities: lines(form.responsibilities),
    requirements: lines(form.requirements),
    featured: false,
    postedHoursAgo: 0
  };

  // Both ends of the band are set, and the ceiling is not below the floor.
  const hasBand = posting.salaryMin > 0 && posting.salaryMax > 0;
  const bandIsValid = hasBand && posting.salaryMax >= posting.salaryMin;

  // What is wrong with a step: { message, field } (field = the id of the input to fix), or null.
  const problemIn = (n) => {
    if (n === 1) {
      if (!form.title.trim()) return { message: 'Give the role a title.', field: 'j-title' };
      if (!form.location.trim()) return { message: 'Say where the role is based.', field: 'j-location' };
    }

    if (n === 2) {
      if (!posting.salaryMin || !posting.salaryMax) return { message: 'Both ends of the salary band are required.', field: 'j-min' };
      if (posting.salaryMax < posting.salaryMin) return { message: 'The ceiling has to be at or above the floor.', field: 'j-max' };
      if (!form.summary.trim()) return { message: 'Write a one-line summary.', field: 'j-summary' };
    }

    return null;
  };

  // Show the problem (if any) and put the cursor in that field.
  const validate = (n) => {
    const problem = problemIn(n);

    if (problem) {
      setError(problem.message);
      document.getElementById(problem.field).focus();
      return false;
    }

    setError('');
    return true;
  };

  const next = () => {
    if (!validate(step)) return;
    setStep(Math.min(STEPS.length, step + 1)); // one step on, but not past the last step
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const back = () => setStep(Math.max(1, step - 1)); // one step back, but not before the first

  const publish = (event) => {
    event.preventDefault();

    // Check both steps again. If one has a problem, go back to it.
    if (!validate(1)) {
      setStep(1);
      return;
    }
    if (!validate(2)) {
      setStep(2);
      return;
    }

    setBusy(true);

    createJob({ ...posting, postedBy: user.id }) // POST /jobs: saves it in db.json and returns a Promise
      .then((saved) => {
        toast('Role published', 'ok');
        navigate(`/job?id=${saved.id}`);
      })
      .catch(() =>
        setError('The role could not be saved. Start the REST API (npm run api) and try again.')
      )
      .finally(() => setBusy(false));
  };

  // The card in the preview: the posting as the board would show it.
  const preview = { ...posting, id: 'preview', company, postedAt: new Date() };

  return (
    <section className="strip strip--tight">
      <div className="wrap split split--rail-right">
        <div>
          <p className="tick tick--flag">For employers</p>
          <h1 style={{ marginTop: 'var(--s3)' }}>Post a role</h1>
          <p style={{ marginTop: 'var(--s2)', color: 'var(--ink-2)', maxWidth: '54ch' }}>
            Three steps. The salary band is required — a listing without one cannot be drawn on the
            scale, and those are the listings people skip.
          </p>

          <div className="wizard-steps" style={{ marginTop: 'var(--s7)' }}>
            {STEPS.map((label, i) => {
              const n = i + 1;

              return (
                <div className={`wizard-step ${stepState(n, step)}`} key={label}>
                  <span className="wizard-step-bar" />
                  <span className="tick">
                    {String(n).padStart(2, '0')} {label}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="form-error" role="alert" hidden={!error}>
            {error}
          </p>

          <form onSubmit={publish}>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }} hidden={step !== 1}>
              <RoleStep form={form} posting={posting} disciplines={disciplines} change={change} />
            </fieldset>

            <fieldset style={{ border: 0, padding: 0, margin: 0 }} hidden={step !== 2}>
              <PayStep form={form} posting={posting} data={data} bandIsValid={bandIsValid} change={change} />
            </fieldset>

            <fieldset style={{ border: 0, padding: 0, margin: 0 }} hidden={step !== 3}>
              <legend className="visually-hidden">Review</legend>
              <Review posting={posting} />
            </fieldset>

            <div className="row row--split" style={{ marginTop: 'var(--s6)' }}>
              <button type="button" className="btn btn--outline" hidden={step === 1} onClick={back}>
                Back
              </button>
              <div className="row row--tight" style={{ marginLeft: 'auto' }}>
                <button type="button" className="btn btn--primary" hidden={step === STEPS.length} onClick={next}>
                  Continue
                </button>
                <button type="submit" className="btn btn--primary" hidden={step !== STEPS.length} disabled={busy}>
                  {busy ? 'Publishing…' : 'Publish role'}
                </button>
              </div>
            </div>
          </form>
        </div>

        <aside aria-label="Live preview">
          <Preview data={data} failed={failed} hasBand={hasBand} job={preview} />
        </aside>
      </div>
    </section>
  );
}

/** Step 1: title, discipline, level, contract and location. */
function RoleStep({ form, posting, disciplines, change }) {
  return (
    <div className="card stack">
      <legend className="visually-hidden">The role</legend>

      <div className="field">
        <label htmlFor="j-title">Role title</label>
        <input
          className="input"
          type="text"
          id="j-title"
          required
          placeholder="Senior Frontend Engineer"
          value={form.title}
          onChange={(e) => change('title', e.target.value)}
        />
        <span className="field-note">The title people will search for, not an internal grade.</span>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="j-discipline">Discipline</label>
          <span className="select-wrap">
            <select
              className="select"
              id="j-discipline"
              value={posting.discipline}
              onChange={(e) => change('discipline', e.target.value)}
            >
              {disciplines.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </span>
        </div>

        <div className="field">
          <label htmlFor="j-level">Level</label>
          <span className="select-wrap">
            <select className="select" id="j-level" value={form.level} onChange={(e) => change('level', e.target.value)}>
              {LEVELS.map((level) => (
                <option key={level}>{level}</option>
              ))}
            </select>
          </span>
        </div>
      </div>

      <div className="grid-2">
        <div className="field">
          <label htmlFor="j-type">Contract</label>
          <span className="select-wrap">
            <select className="select" id="j-type" value={form.type} onChange={(e) => change('type', e.target.value)}>
              {CONTRACTS.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </span>
        </div>

        <div className="field">
          <label htmlFor="j-location">Location</label>
          <input
            className="input"
            type="text"
            id="j-location"
            required
            placeholder="London, UK"
            value={form.location}
            onChange={(e) => change('location', e.target.value)}
          />
        </div>
      </div>

      <label className="check">
        <input type="checkbox" checked={form.remote} onChange={(e) => change('remote', e.target.checked)} />
        <span>This role can be done remotely</span>
      </label>
    </div>
  );
}

/** Step 2: the salary band (drawn on the scale as it is typed), the summary, skills and lists. */
function PayStep({ form, posting, data, bandIsValid, change }) {
  return (
    <div className="card stack">
      <legend className="visually-hidden">Pay and detail</legend>

      <div>
        <p className="field-label" style={{ marginBottom: 'var(--s3)' }}>
          Salary band, USD per year
        </p>

        <div className="grid-2">
          <div className="field">
            <label htmlFor="j-min">Floor</label>
            <input
              className="input"
              type="number"
              id="j-min"
              required
              min="20000"
              max="600000"
              step="1000"
              placeholder="140000"
              inputMode="numeric"
              value={form.min}
              onChange={(e) => change('min', e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="j-max">Ceiling</label>
            <input
              className="input"
              type="number"
              id="j-max"
              required
              min="20000"
              max="600000"
              step="1000"
              placeholder="180000"
              inputMode="numeric"
              value={form.max}
              onChange={(e) => change('max', e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: 'var(--s4)' }}>
          {data && bandIsValid && (
            <>
              <div className="row row--split" style={{ marginBottom: 6 }}>
                <span className="tick">On the board's scale</span>
                <span className="figure" style={{ fontSize: 'var(--t-xs)' }}>
                  {money(posting.salaryMin)} – {money(posting.salaryMax)}
                </span>
              </div>
              <PayScale min={posting.salaryMin} max={posting.salaryMax} domain={data.domain} size="lg" />
              <PayAxis domain={data.domain} />
            </>
          )}
          {data && !bandIsValid && <p className="field-note">Set both ends of the band to see it on the scale.</p>}
        </div>
      </div>

      <div className="field">
        <label htmlFor="j-summary">One-line summary</label>
        <textarea
          className="textarea"
          id="j-summary"
          rows="2"
          required
          placeholder="What the person will actually work on."
          value={form.summary}
          onChange={(e) => change('summary', e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="j-tags">Skills</label>
        <input
          className="input"
          type="text"
          id="j-tags"
          placeholder="React, TypeScript, Accessibility"
          value={form.tags}
          onChange={(e) => change('tags', e.target.value)}
        />
        <span className="field-note">Separate with commas. These are what candidate profiles match against.</span>
      </div>

      <div className="field">
        <label htmlFor="j-resp">What they will do</label>
        <textarea
          className="textarea"
          id="j-resp"
          rows="4"
          placeholder="One per line."
          value={form.responsibilities}
          onChange={(e) => change('responsibilities', e.target.value)}
        />
        <span className="field-note">One per line.</span>
      </div>

      <div className="field">
        <label htmlFor="j-req">What you are looking for</label>
        <textarea
          className="textarea"
          id="j-req"
          rows="4"
          placeholder="One per line."
          value={form.requirements}
          onChange={(e) => change('requirements', e.target.value)}
        />
        <span className="field-note">One per line.</span>
      </div>
    </div>
  );
}

/** Step 3: everything that will be saved, to check before publishing. */
function Review({ posting }) {
  const facts = [
    ['Title', posting.title],
    ['Company', posting.companyName],
    ['Discipline', posting.discipline],
    ['Level', posting.level],
    ['Contract', posting.type],
    ['Location', `${posting.location}${posting.remote ? ' · remote' : ''}`],
    ['Band', `${money(posting.salaryMin)} – ${money(posting.salaryMax)}`],
    ['Skills', posting.tags.length || 'none']
  ];

  return (
    <div className="card stack">
      <h2 style={{ fontSize: 'var(--t-lg)' }}>Check it over</h2>

      <dl className="co-facts" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>
        {facts.map(([label, value]) => (
          <div className="co-fact" key={label}>
            <dt className="tick">{label}</dt>
            <dd className="co-fact-value">{value}</dd>
          </div>
        ))}
      </dl>

      <div>
        <p className="tick" style={{ marginBottom: 'var(--s2)' }}>
          Summary
        </p>
        <p style={{ fontSize: 'var(--t-sm)', color: 'var(--ink-2)' }}>{posting.summary}</p>
      </div>

      {posting.responsibilities.length > 0 && (
        <div>
          <p className="tick" style={{ marginBottom: 'var(--s3)' }}>
            What they will do
          </p>
          <ul className="bullets">
            {posting.responsibilities.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {posting.requirements.length > 0 && (
        <div>
          <p className="tick" style={{ marginBottom: 'var(--s3)' }}>
            What you are looking for
          </p>
          <ul className="bullets">
            {posting.requirements.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** The sidebar: the posting drawn as a job card, once it has a salary band. */
function Preview({ data, failed, hasBand, job }) {
  return (
    <div className="preview-sticky">
      <p className="tick" style={{ marginBottom: 'var(--s3)' }}>
        How it will look on the board
      </p>
      <div>
        {failed && (
          <div className="card">
            <p className="tick">Preview unavailable</p>
            <p style={{ fontSize: 'var(--t-sm)', color: 'var(--ink-2)', marginTop: 'var(--s3)' }}>
              The board data did not load, so the scale cannot be drawn. Start the app with npm
              run dev and reload.
            </p>
          </div>
        )}
        {data && hasBand && <JobCard job={job} domain={data.domain} />}
        {data && !hasBand && (
          <div className="card" style={{ borderStyle: 'dashed' }}>
            <p className="tick">Waiting on a salary band</p>
            <p style={{ fontSize: 'var(--t-sm)', color: 'var(--ink-2)', marginTop: 'var(--s3)' }}>
              Once you set a floor and a ceiling, the card appears here exactly as it will on
              the board.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
