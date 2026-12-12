import plan from '../public/hive-help-2027.json';

/** Draft annual themes for the 2027 shared HIVE Help board.
 * Partners, dates and the spring proposals still need confirmation.
 * This content does not create boards, events, tasks or permissions.
 */
export type HiveHelpTheme = {
  month: number;
  focus: string;
  status: 'planned' | 'proposed';
};

export const HIVE_HELP_2027: readonly HiveHelpTheme[] = plan as HiveHelpTheme[];

/** Return an annual theme only for the 2027 vintage; never reuse it for another year. */
export function hiveHelpThemeFor(year: number, month: number): HiveHelpTheme | null {
  if (year !== 2027 || !Number.isInteger(month) || month < 1 || month > 12) return null;
  return HIVE_HELP_2027.find((theme) => theme.month === month) ?? null;
}
