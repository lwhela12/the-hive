import { ADMIN_DESTINATION, NAV_DESTINATIONS } from './navigation';

const DEEP_ORIGINS: ReadonlyArray<readonly [prefix: string, label: string]> = [
  ['/hive-wide-boards', 'Boards'],
  ['/meeting-helper', 'Meeting Helper'],
  ['/vintage-meeting-guide', 'Meeting Helper'],
  ['/vintage-event', 'Calendar'],
  ['/vintage-profile', 'Members'],
  ['/monthly-tuneup', 'Before we meet'],
  ['/arrival-board', 'Arrival Board'],
  ['/newsletter', 'The Buzz'],
  ['/checkin', 'Before we meet'],
  ['/halfway', 'End of the month'],
  ['/endofmonth', 'End of the month'],
  ['/approve', 'Approving a check-in'],
  ['/join', 'Joining a HIVE'],
  ['/login', 'Signing in'],
  ['/board', 'Boards'],
  ['/messages', 'Messages'],
  ['/meetings', 'Meetings'],
  ['/members', 'Members'],
  ['/admin', 'Admin'],
];

const routeLabels = new Map<string, string>();
for (const destination of [...NAV_DESTINATIONS, ADMIN_DESTINATION]) {
  if (destination.route !== '/app-feedback') routeLabels.set(destination.route, destination.label);
  if (destination.wideRoute) routeLabels.set(destination.wideRoute, destination.label);
}
routeLabels.set('/hive-wide', 'HIVE-Wide');
routeLabels.set('/hive', 'Home');

/** A friendly, allow-listed label. Unknown/deep-link origins stay editable and blank. */
export function feedbackLabelForPath(pathname: string | null | undefined): string | null {
  const path = (pathname ?? '').split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/app-feedback') return null;
  const exact = routeLabels.get(path);
  if (exact) return exact;
  const deep = DEEP_ORIGINS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`));
  return deep?.[1] ?? null;
}

export function validFeedbackOriginLabel(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim().slice(0, 80);
  if (!clean) return null;
  const allowed = new Set([
    ...routeLabels.values(),
    ...DEEP_ORIGINS.map(([, label]) => label),
  ]);
  return allowed.has(clean) ? clean : null;
}

/**
 * A safe return door for App Feedback. Deep pages return to their canonical
 * parent; unknown paths never become a redirect target.
 */
export function feedbackReturnPathForPath(pathname: string | null | undefined): string | null {
  const path = (pathname ?? '').split('?')[0].replace(/\/+$/, '') || '/';
  if (path === '/app-feedback') return null;
  if (path === '/vintage-meeting-guide') return '/meetings';
  if (path === '/vintage-event') return '/meeting-helper';
  if (path === '/vintage-profile') return '/members';
  if (routeLabels.has(path) || path === '/hive-wide' || path === '/hive') return path;
  return DEEP_ORIGINS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[0] ?? null;
}

export function validFeedbackOriginPath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const clean = value.trim();
  return feedbackReturnPathForPath(clean) === clean ? clean : null;
}

/** Compatibility for feedback links opened before originPath existed. */
export function feedbackReturnPathForLabel(label: string | null | undefined): string | null {
  if (!label) return null;
  if (label === 'HIVE-Wide') return '/hive-wide';
  for (const [route, routeLabel] of routeLabels) {
    if (routeLabel === label) return route;
  }
  return DEEP_ORIGINS.find(([, deepLabel]) => deepLabel === label)?.[0] ?? null;
}

export const FEEDBACK_WHERE_OPTIONS = Array.from(new Set([
  ...NAV_DESTINATIONS.filter((item) => item.route !== '/app-feedback').map((item) => item.label),
  ...DEEP_ORIGINS.map(([, label]) => label),
  'HIVE-Wide',
  'The whole app',
  'Somewhere else',
]));
