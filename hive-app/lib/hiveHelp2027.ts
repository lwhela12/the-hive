/** Draft annual themes for the 2027 shared HIVE Help board.
 * Partners, dates and the spring proposals still need confirmation.
 * This content does not create boards, events, tasks or permissions.
 */
export type HiveHelpTheme = {
  month: number;
  focus: string;
  status: 'planned' | 'proposed';
};

export const HIVE_HELP_2027: readonly HiveHelpTheme[] = [
  { month: 1, focus: 'Meet the group and establish the year', status: 'planned' },
  { month: 2, focus: 'Love Week', status: 'planned' },
  { month: 3, focus: 'Support women', status: 'proposed' },
  { month: 4, focus: 'Native planting and pollinators', status: 'proposed' },
  { month: 5, focus: 'Care for caregivers', status: 'proposed' },
  { month: 6, focus: 'Support the LGBTQIA+ community', status: 'planned' },
  { month: 7, focus: 'Clean up after fireworks', status: 'planned' },
  { month: 8, focus: 'Collect school supplies', status: 'planned' },
  { month: 9, focus: 'Collect meal containers', status: 'planned' },
  { month: 10, focus: 'Collect nonperishable food', status: 'planned' },
  { month: 11, focus: 'Prepare and deliver Thanksgiving meals', status: 'planned' },
  { month: 12, focus: 'Beanies and essentials satchels', status: 'planned' },
];

/** Return an annual theme only for the 2027 vintage; never reuse it for another year. */
export function hiveHelpThemeFor(year: number, month: number): HiveHelpTheme | null {
  if (year !== 2027 || !Number.isInteger(month) || month < 1 || month > 12) return null;
  return HIVE_HELP_2027.find((theme) => theme.month === month) ?? null;
}
