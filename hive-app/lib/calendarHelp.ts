import { hiveHelpThemeFor } from './hiveHelp2027';
import { currentMonthlyHelpPost, monthlyHelpWindow } from './monthlyHiveHelp';

export type CalendarPost = { title: string; created_at: string };
export type HelpHeading = { focus: string; status: 'posted' | 'planned' | 'proposed' };

// A posted focus supersedes the annual plan without creating a second board,
// a calendar event, or a reminder for anyone.
export function calendarHelp(month: string, posts: CalendarPost[] = []): HelpHeading | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null;
  const posted = currentMonthlyHelpPost(posts, month);
  if (posted) {
    const focus = posted.title.replace(/^[a-z]+\s+HIVE Help(?:ers)?\s*[—–-]+\s*/i, '').trim();
    return { focus: focus.charAt(0).toUpperCase() + focus.slice(1), status: 'posted' };
  }
  const [year, number] = month.split('-').map(Number);
  return hiveHelpThemeFor(year, number);
}

// Only offer a new thread when it would be picked up by the calendar.
// The posting controls live in the owner's Legacy meeting, never on member calendars.
export function canAnnounceFocus(month: string, today: string, theme: HelpHeading | null) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && theme?.status !== 'posted' &&
    month >= today.slice(0, 7) && today >= monthlyHelpWindow(month).earliest;
}

export function helpHeading(theme: HelpHeading | null) {
  return theme ? 'HIVE Help' + (theme.status === 'proposed' ? ' (proposed)' : '') + ' · ' + theme.focus
    : 'HIVE Help · Focus to be announced';
}
