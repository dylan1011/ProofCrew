// @ts-check
// What large professional systems have, apart from the product idea itself. Nobody has to know this list: the plan must
// answer it, plain code checks the answer, and each point has a person who builds it. Points that need paid services,
// several servers or a lawyer are left out on purpose.
import fs from 'node:fs';
import path from 'node:path';

/** @typedef {{ area: string, name: string, owner: string, base: boolean, text: string, files?: readonly (readonly string[])[] }} Capability */
export const FIELDS_OF_WORK = Object.freeze({ access: 'Accounts and access', security: 'Security', data: 'Data', scale: 'Scale', availability: 'Availability', monitoring: 'Monitoring', delivery: 'Quality and delivery', experience: 'User experience', business: 'Business and admin' });

/** @param {string} area @param {string} name @param {string} owner @param {string} text @param {{ base?: boolean, files?: string[][] }} [more] @returns {Capability} */
const c = (area, name, owner, text, { base = false, files } = {}) => ({ area, name, owner, base, text, ...(files && { files }) });

/** "base" is needed by almost every real product. "files": each group must have at least one file that exists. @type {Readonly<Record<string, Capability>>} */
export const CAPABILITIES = Object.freeze({
  'sign-in': c('access', 'Sign-in and recovery', 'identity', 'sign-up, sign-in, sign-out, password reset, checked email, safe sessions', { base: true }),
  roles: c('access', 'Roles and permissions', 'identity', 'who may do what, always checked on the server', { base: true }),
  'two-step': c('access', 'Two-step sign-in', 'identity', 'codes from an app (TOTP) and recovery codes'),
  sso: c('access', 'Company sign-in', 'identity', 'OpenID Connect with any provider, tested with a local stand-in'),
  teams: c('access', 'Teams and organizations', 'identity', 'invitations, and data of one customer that no other customer can reach'),
  audit: c('access', 'Audit log', 'identity', 'who did what and when, only added to, with search and export'),

  input: c('security', 'Safe input and output', 'backend', 'every input checked with a schema, protection from injection, XSS and CSRF', { base: true }),
  secrets: c('security', 'Secrets outside the code', 'platform', 'all keys from the environment, checked at the start, with an example file', { base: true, files: [['.env.example', '.env.sample', 'config/example.env']] }),
  limits: c('security', 'Limits against abuse', 'backend', 'rate limits, size limits, locked accounts after many wrong tries', { base: true }),
  encryption: c('security', 'Protected data', 'backend', 'safe headers, hashed passwords, encryption of very private fields, ready for HTTPS', { base: true }),
  supply: c('security', 'Checked packages', 'delivery', 'a lock file, a package check in CI, a list of all parts (SBOM)'),

  database: c('data', 'A real database', 'data', 'transactions, constraints, indexes and versioned migrations that can go back', { base: true }),
  backup: c('data', 'Backup and restore', 'data', 'one command for each, and a test that restores into an empty database', { base: true }),
  'own-data': c('data', 'Own data', 'data', 'history, export and deletion of the data of one user', { base: true }),
  retention: c('data', 'Rules for old data', 'data', 'how long each kind of data is kept, and a job that removes it'),

  paging: c('scale', 'Large lists', 'backend', 'pages with a cursor, no repeated queries, measured with much data', { base: true }),
  stateless: c('scale', 'Ready for more servers', 'platform', 'no state in the memory of one server, so more of them can be added later'),
  jobs: c('scale', 'Background jobs', 'backend', 'slow work in a queue with tries, limits and a place for failed jobs'),
  cache: c('scale', 'Cache', 'backend', 'only where a number shows the need, with a rule for when it is renewed'),

  health: c('availability', 'Health and clean stop', 'sre', 'live and ready routes, and a stop that finishes the running requests', { base: true }),
  retry: c('availability', 'Timeouts and retries', 'backend', 'for every call to another system, with a growing wait and a circuit breaker', { base: true }),
  rollback: c('availability', 'Update and way back', 'delivery', 'steps for a new version without a stop, and one command to go back', { base: true }),

  logs: c('monitoring', 'Logs that explain', 'monitoring', 'JSON logs with a request id and without private data', { base: true }),
  metrics: c('monitoring', 'Metrics', 'monitoring', 'a Prometheus route for requests, errors, times and the main actions of the business', { files: [['ops/prometheus/prometheus.yml', 'ops/prometheus/prometheus.yaml']] }),
  dashboards: c('monitoring', 'Dashboards', 'monitoring', 'Grafana dashboards as files, so they start with the system', { files: [['ops/grafana/dashboards/*.json']] }),
  alerts: c('monitoring', 'Alerts and goals', 'monitoring', 'targets for time and errors, alert rules, and what to do for each alert', { files: [['ops/prometheus/alerts.yml', 'ops/prometheus/alerts.yaml']] }),
  tracing: c('monitoring', 'Tracing', 'monitoring', 'OpenTelemetry through the whole request, switched off when no collector is set'),
  status: c('monitoring', 'Status page', 'monitoring', 'a public page with the state of the main parts'),

  ci: c('delivery', 'Automatic checks', 'delivery', 'build, tests, types and package check for every change', { base: true, files: [['.github/workflows/*.yml', '.github/workflows/*.yaml', '.gitlab-ci.yml', 'Jenkinsfile']] }),
  containers: c('delivery', 'Start with one command', 'delivery', 'a small container image without root, and a compose file with everything around it', { files: [['Dockerfile', 'Containerfile'], ['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml']] }),
  'e2e': c('delivery', 'End-to-end tests', 'frontend', 'the main jobs of a user in a real browser', { base: true }),
  load: c('delivery', 'Load test', 'delivery', 'a script such as k6 with target numbers, and honest words about what one computer can show', { files: [['ops/load/*.js', 'ops/load/*.ts', 'ops/load/*.py', 'ops/load/*.mjs']] }),
  flags: c('delivery', 'Feature switches', 'delivery', 'switch a feature on for some users without a new version'),
  infrastructure: c('delivery', 'Infrastructure as files', 'delivery', 'OpenTofu or Terraform for one cheap server, never applied by the crew', { files: [['ops/terraform/*.tf', 'ops/tofu/*.tf', 'infra/*.tf']] }),

  states: c('experience', 'Complete screens', 'frontend', 'phone and computer, empty, loading and error states', { base: true }),
  accessible: c('experience', 'For everybody', 'frontend', 'keyboard, screen reader and contrast (WCAG 2.2 AA)', { base: true }),
  search: c('experience', 'Search, filter and settings', 'frontend', 'find things fast, and keep the choices of the user', { base: true }),
  notifications: c('experience', 'Notifications', 'integrations', 'in the product and by email, with a choice of what to get'),
  languages: c('experience', 'Languages and time zones', 'frontend', 'texts in files, dates and numbers in the form of the user'),
  welcome: c('experience', 'First use and help', 'frontend', 'a short guide, example data that is marked, and help at the right place'),

  admin: c('business', 'Admin area', 'backoffice', 'users, settings and problems, only for administrators and with audit entries'),
  plans: c('business', 'Plans and billing', 'backoffice', 'plans, limits and invoices behind an interface, in the test mode of the payment service only'),
  reports: c('business', 'Usage reports', 'backoffice', 'numbers for the owner, without following single people'),
  api: c('business', 'Public API', 'integrations', 'versioned, with keys that can be removed, limits, and an OpenAPI file', { files: [['docs/openapi.json', 'docs/openapi.yaml', 'docs/openapi.yml', 'openapi.json', 'openapi.yaml', 'openapi.yml']] }),
  webhooks: c('business', 'Webhooks', 'integrations', 'signed messages to other systems, with tries and a log'),
  connect: c('business', 'Connections to other tools', 'integrations', 'import, export and one clean place for each outside system, with a stand-in for tests'),
  tickets: c('business', 'Support requests', 'backoffice', 'users can report a problem, and the owner can answer'),
});

/** @typedef {{ id: string, build: boolean, phase: number, how: string }} CapabilityAnswer */
/** Which points a plan must answer. @param {Record<string, unknown>} config @returns {string[]} */
export const asked = (config) => (config['simple'] === true ? [] : Object.keys(CAPABILITIES).filter((id) => config['enterprise'] === true || CAPABILITIES[id]?.base));

/** The list for the planner. @param {readonly string[]} ids */
export const capabilityList = (ids) => ids.map((id) => { const x = CAPABILITIES[id]; return x ? `- ${id} (${x.owner}): ${x.name}. ${x.text}${x.files ? `. Files: ${x.files.map((g) => g[0]).join(', ')}` : ''}` : ''; }).join('\n');

/** @param {{ phases: readonly unknown[], capabilities?: CapabilityAnswer[] }} plan @param {readonly string[]} ids @returns {string[]} */
export function capabilityProblems(plan, ids) {
  const answers = new Map((plan.capabilities ?? []).map((a) => [a.id, a]));
  return ids.flatMap((id) => {
    const a = answers.get(id), name = CAPABILITIES[id]?.name ?? id;
    if (!a) return [`"capabilities" has no answer for "${id}": ${name}`];
    if (a.build && (!Number.isInteger(a.phase) || a.phase < 1 || a.phase > plan.phases.length)) return [`"${id}" has phase ${a.phase}, but the plan has phases 1 to ${plan.phases.length}`];
    if (a.how.trim().length < 15) return [`"${id}" needs ${a.build ? 'a sentence that says how it is built and proved' : 'an honest reason why this product does not need it'}`];
    return [];
  });
}

/** @param {string} dir @param {string} pattern "*" stands for a part of one file name. @returns {string[]} */
function matching(dir, pattern) {
  if (!pattern.includes('*')) return fs.lstatSync(path.join(dir, pattern), { throwIfNoEntry: false })?.isFile() ? [pattern] : [];
  const folder = path.dirname(pattern), [before = '', after = ''] = path.basename(pattern).split('*');
  if (!fs.lstatSync(path.join(dir, folder), { throwIfNoEntry: false })?.isDirectory()) return [];
  return fs.readdirSync(path.join(dir, folder), { withFileTypes: true }).filter((f) => f.isFile() && f.name.startsWith(before) && f.name.endsWith(after)).map((f) => path.join(folder, f.name));
}

/** Names of metrics in a query, without functions, labels and what every program gives by itself. @param {string} query @returns {string[]} */
export function metricsIn(query) {
  const plain = query.replace(/"(?:[^"\\]|\\.)*"/g, '').replace(/\{[^}]*\}/g, ' ').replace(/\[[^\]]*\]/g, ' ').replace(/\b(?:by|without|on|ignoring|group_left|group_right)\s*\([^)]*\)/g, ' ');
  return [...new Set([...plain.matchAll(/[a-zA-Z_:][\w:]*(?!\w*\s*\()/g)].map((m) => m[0]).filter((n) => n.includes('_') && !/^(?:process_|nodejs_|python_|go_|jvm_|node_|container_|probe_|scrape_|ALERTS)/.test(n)).map((n) => n.replace(/_(?:bucket|count|sum|total|created)$/, '')))];
}

/** @param {unknown} v @returns {string[]} */
const queries = (v) => (Array.isArray(v) ? v.flatMap(queries) : typeof v === 'object' && v !== null ? Object.entries(v).flatMap(([k, x]) => (k === 'expr' && typeof x === 'string' ? [x] : queries(x))) : []);

/**
 * Plain code looks at the files for other tools: are they there, can they be read, and do the dashboards ask for numbers that
 * the product really gives? Nothing is started here.
 * @param {string} dir @param {readonly string[]} files All files of the project. @param {{ capabilities?: CapabilityAnswer[] }} plan @returns {string[]}
 */
export function kitProblems(dir, files, plan) {
  /** @type {string[]} */
  const problems = [];
  /** @type {{ file: string, query: string }[]} */
  const used = [];
  for (const a of (plan.capabilities ?? []).filter((x) => x.build)) {
    for (const group of CAPABILITIES[a.id]?.files ?? []) {
      const found = group.flatMap((g) => matching(dir, g));
      if (!found.length) { problems.push(`${CAPABILITIES[a.id]?.name}: there is no ${group.join(' or ')}`); continue; }
      for (const file of found) {
        const text = fs.readFileSync(path.join(dir, file), 'utf8').slice(0, 2_000_000);
        if (text.trim().length < 20) problems.push(`${file} is almost empty`);
        if (a.id === 'dashboards') {
          try {
            const q = queries(JSON.parse(text));
            if (!q.length) problems.push(`${file} has no panel that asks for a number`);
            used.push(...q.map((query) => ({ file, query })));
          } catch { problems.push(`${file} is not correct JSON, so Grafana cannot open it`); }
        }
        if (a.id === 'alerts') {
          const q = [...text.matchAll(/^\s*expr:\s*(?:[|>][-+]?\s*\n((?:\s{6,}.*\n?)+)|(.+))$/gm)].map((m) => (m[1] ?? m[2] ?? '').trim());
          if (!q.length) problems.push(`${file} has no alert rule`);
          used.push(...q.map((query) => ({ file, query })));
        }
        if (/^(?:Dockerfile|Containerfile)$/.test(file) && !/^\s*USER\s+\S/m.test(text)) problems.push(`${file} runs as root. Add a USER`);
      }
    }
  }
  if (used.length) {
    // A dashboard for numbers that do not exist looks good and shows nothing.
    const code = files.filter((f) => /\.(?:[cm]?[jt]sx?|py|go|rb|php|java|kt|cs|rs)$/.test(f) && !/(?:^|\/)(?:node_modules|proofcrew-tests|ops)\//.test(f)).map((f) => { const s = fs.lstatSync(path.join(dir, f), { throwIfNoEntry: false }); return s?.isFile() && s.size < 1_000_000 ? fs.readFileSync(path.join(dir, f), 'utf8') : ''; }).join('\n');
    /** @type {Set<string>} */
    const said = new Set();
    for (const { file, query } of used) for (const name of metricsIn(query)) if (!code.includes(name) && !said.has(name)) { said.add(name); problems.push(`${file} asks for "${name}", but the code never makes this number`); }
  }
  return problems.slice(0, 40);
}
