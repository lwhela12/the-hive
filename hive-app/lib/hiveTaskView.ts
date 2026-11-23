/** A task is supplied by the canonical, member-authorized task service. */
export type HiveTask = {
  taskId: string;
  title: string;
  status: 'planned' | 'open' | 'in_progress' | 'waiting' | 'blocked' | 'done';
  ownerId: string | null;
  dueDay: string | null;
  revision: string;
};
export type TaskAudience = 'team' | 'mine';
export type TaskView = 'board' | 'list' | 'calendar';
export function visibleHiveTasks(tasks: HiveTask[], audience: TaskAudience, memberId: string): HiveTask[] {
  return audience === 'mine' ? tasks.filter(task => task.ownerId === memberId) : tasks;
}
export function groupHiveTasks(tasks: HiveTask[], view: TaskView): { key: string; title: string; tasks: HiveTask[] }[] {
  if (view === 'board') return ([['planned','Planned'],['open','To do'],['in_progress','In progress'],['waiting','Waiting'],['blocked','Blocked'],['done','Done']] as const).map(([key,title]) => ({key,title,tasks:tasks.filter(task => task.status === key)}));
  if (view === 'calendar') {
    const days = [...new Set(tasks.map(task => task.dueDay).filter((day): day is string => !!day))].sort();
    const groups = days.map(day => ({key:day,title:day,tasks:tasks.filter(task => task.dueDay === day)}));
    const unscheduled=tasks.filter(task => task.dueDay === null);
    if (unscheduled.length) groups.push({key:'unscheduled',title:'No due date',tasks:unscheduled});
    return groups;
  }
  return [{key:'all',title:'Tasks',tasks}];
}

/** UTC date arithmetic keeps a date-only deadline on its chosen calendar day. */
export function taskCalendarMonth(year: number, month: number): { day: string | null; key: string }[] {
  if (!Number.isInteger(year) || year < 1000 || year > 9999 || !Number.isInteger(month) || month < 0 || month > 11) throw new Error('Invalid calendar month');
  const weekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: { day: string | null; key: string }[] = [];
  for (let i=0; i<weekday; i++) cells.push({day:null,key:`blank-${i}`});
  for (let date=1; date<=count; date++) {
    const day=`${year}-${String(month+1).padStart(2,'0')}-${String(date).padStart(2,'0')}`;
    cells.push({day,key:day});
  }
  return cells;
}
