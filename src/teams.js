// Everybody who works in the office. "ai: false" means plain code does the job, which is free and exact.
export const TEAMS = {
  managers: 'Managers', product: 'Product', architecture: 'Architecture', design: 'Design', security: 'Security and privacy', developers: 'Developers', systems: 'Business systems',
  testers: 'Test lab', operations: 'Operations', panel: 'User lab', release: 'Release desk',
};
const p = (team, name, role, job, ai = true) => ({ team, name, role, job, ai });
export const PEOPLE = {
  commander: p('managers', 'Marcus', 'Commander', 'Plans the tasks and chairs meetings'),
  clerk: p('managers', 'Ingrid', 'Clerk', 'Checks every handover, keeps the work log and notifies you', false),
  product: p('product', 'Sofia', 'Product manager', 'Writes what "finished" means, and refuses what nobody needs'),
  scout: p('product', 'Amara', 'Scout', 'Researches other products, and compares ours with them'),
  architect: p('architecture', 'Anton', 'Architect', 'Decides the structure, the data and the limits, each with a reason'),
  referee: p('architecture', 'Walter', 'Referee', 'Reviews the code, and decides if a disputed test is fair'),
  designer: p('design', 'Elena', 'Designer', 'Designs the screens, the user flow and the words on them'),
  writer: p('design', 'Tessa', 'Writer', 'Writes the user guide and all instructions'),
  protection: p('security', 'Yara', 'Security engineer', 'Lists the dangers before the code exists, and builds the protection'),
  privacy: p('security', 'Paul', 'Privacy', 'Sets the rules for personal data: consent, export and deletion'),
  frontend: p('developers', 'Mei', 'Frontend', 'Builds screens'),
  backend: p('developers', 'Kofi', 'Backend', 'Builds server logic and API routes'),
  data: p('developers', 'Priya', 'Data', 'Builds the database and migrations'),
  platform: p('developers', 'Diego', 'Platform', 'Builds project setup, CI and hosting files'),
  medic: p('developers', 'Rosa', 'Medic', 'Fixes what the tests prove is broken'),
  mobileapp: p('developers', 'Luis', 'Mobile app', 'Joins only when a phone app is needed'),
  aiengineer: p('developers', 'Arun', 'AI engineer', 'Joins only when the product itself uses AI'),
  unit: p('testers', 'Leila', 'Unit', 'Single functions and edge cases'),
  integration: p('testers', 'Tom', 'Integration', 'Parts working together, saved data and old features'),
  api: p('testers', 'Nia', 'API', 'Every API route: rights, wrong input, status codes'),
  security: p('testers', 'Viktor', 'Security', 'Tries to break in'),
  ui: p('testers', 'Freya', 'UI', 'Behaviour of complete user flows on the screens'),
  performance: p('testers', 'Jamal', 'Speed', 'Load, large amounts of data and slow paths'),
  accessibility: p('testers', 'Grace', 'Access', 'Use with a keyboard and a screen reader'),
  chaos: p('testers', 'Ruby', 'Chaos', 'Availability: crashes, restarts, lost connections and bad timing'),
  recovery: p('testers', 'Noor', 'Recovery', 'Data safety: backup, restore, updates of the database and lost data'),
  sre: p('operations', 'Samuel', 'SRE', 'Adds health checks, logs and a runbook'),
  monitoring: p('operations', 'Nadia', 'Monitoring', 'Builds logs, metrics, dashboards and alerts, for example with Prometheus and Grafana'),
  delivery: p('operations', 'Mateo', 'Delivery', 'Builds automatic checks, containers, load tests and the way back'),
  watcher: p('operations', 'Hana', 'Watcher', 'Checks the live app day and night', false),
  support: p('operations', 'Clara', 'Support', 'Finds the cause of incidents and tickets'),
  identity: p('systems', 'Ines', 'Identity', 'Builds accounts, roles, company sign-in, teams and the audit log'),
  integrations: p('systems', 'Ravi', 'Integrations', 'Builds the public API, webhooks, messages and connections to other tools'),
  backoffice: p('systems', 'Hanna', 'Admin', 'Builds the admin area, plans, reports and support requests'),
  payments: p('systems', 'Greta', 'Payments', 'Joins only when the product takes money'),
  flow: p('panel', 'Judith', 'Flow', 'Product manager. Follows every step to the goal'),
  firsttime: p('panel', 'Zola', 'First use', 'Usability researcher. Judges the first five minutes'),
  look: p('panel', 'Henrik', 'Look', 'Senior designer. Judges layout, text and visual order'),
  mobile: p('panel', 'Camila', 'Mobile', 'Mobile specialist. Uses it in a hurry on a small phone'),
  business: p('panel', 'Omar', 'Business', 'Operations lead. Uses it all day with real amounts of data'),
  evaluator: p('release', 'Edith', 'Evaluator', 'Writes a secret exam from your goal, then grades the finished product'),
};
export const inTeam = (team) => Object.keys(PEOPLE).filter((k) => PEOPLE[k].team === team);
export const TESTERS = inTeam('testers');
export const PANEL = inTeam('panel');
export const BUILDERS = ['frontend', 'backend', 'data', 'platform', 'sre', 'monitoring', 'delivery', 'identity', 'integrations', 'backoffice', 'protection', 'payments', 'aiengineer', 'mobileapp', 'writer'];
/** People who come only when the plan has work for them. @param {{ phases: { tasks: { owner: string }[] }[] } | null} plan */
export const notNeeded = (plan) => { const at = new Set(plan?.phases.flatMap((x) => x.tasks.map((t) => t.owner))); return plan ? BUILDERS.filter((b) => !at.has(b) && !['protection', 'writer'].includes(b)) : []; };
// How a person is written in logs and reports, for example "Kofi (Backend)".
export const full = (id) => (PEOPLE[id] ? `${PEOPLE[id].name} (${PEOPLE[id].role})` : id === 'you' ? 'You' : id);
