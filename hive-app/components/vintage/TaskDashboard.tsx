import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TaskCalendar } from './TaskCalendar';
import { formatDateMedium, formatTime } from '../../lib/dateUtils';
import { useAuth } from '../../lib/hooks/useAuth';
import { accentPalette, hiveAccent, hiveOnDark } from '../../lib/hiveBrand';
import { visibleHiveTasks, type HiveTask, type TaskAudience, type TaskView } from '../../lib/hiveTaskView';

type Props = {
  memberId: string;
  tasks: HiveTask[];
  memberNames?: Record<string, string>;
  loadedAt?: Date;
  onRefresh?: () => void;
  onOpenTask: (id: string) => void;
};

type DueFilter = 'all' | 'dated';

const STATUS_META: Record<
  HiveTask['status'],
  { label: string; badgeBg: string; badgeInk: string; stripe: string }
> = {
  planned: { label: 'Planned', badgeBg: '#EFE9D9', badgeInk: '#5E4B27', stripe: '#BD9348' },
  open: { label: 'To do', badgeBg: '#F4EAD1', badgeInk: '#6C521A', stripe: '#BD9348' },
  in_progress: { label: 'In progress', badgeBg: '#DCEBFA', badgeInk: '#0D4B7A', stripe: '#2F82C2' },
  waiting: { label: 'Waiting', badgeBg: '#F6E8CC', badgeInk: '#7A5415', stripe: '#C9963B' },
  blocked: { label: 'Blocked', badgeBg: '#F8DFDC', badgeInk: '#8A2D23', stripe: '#C25144' },
  done: { label: 'Done', badgeBg: '#DDEEE0', badgeInk: '#1F5E2B', stripe: '#3A8749' },
};

const MEMBER_CHIP_TONES = [
  { bg: '#E6F4EA', border: '#9EC9AA', dot: '#2E7D45', ink: '#1E522E' },
  { bg: '#FDF0DF', border: '#E4BD89', dot: '#C47B2B', ink: '#7A4A12' },
  { bg: '#E7F0FA', border: '#9CC0E4', dot: '#2F82C2', ink: '#124670' },
  { bg: '#F2E9FA', border: '#C9AEE2', dot: '#7E54A8', ink: '#4F3070' },
  { bg: '#FBE9ED', border: '#E3AEB9', dot: '#BA4E66', ink: '#7B293C' },
];

function shortMemberName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, '').trim().split(/\s+/)[0] || name;
}

function toneForOwner(ownerId: string | null): (typeof MEMBER_CHIP_TONES)[number] {
  if (!ownerId) return { bg: '#EFECE3', border: '#D7CEBB', dot: '#8A816E', ink: '#575043' };
  let hash = 0;
  for (let i = 0; i < ownerId.length; i += 1) hash = (hash * 31 + ownerId.charCodeAt(i)) >>> 0;
  return MEMBER_CHIP_TONES[hash % MEMBER_CHIP_TONES.length];
}

function formatLoadedClock(date?: Date): string {
  if (!date) return '';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `Loaded ${formatTime(`${hh}:${mm}`)}`;
}

/** Presentation only: callers must supply real, authorized canonical tasks. */
export function TaskDashboard({ memberId, tasks, memberNames = {}, loadedAt, onRefresh, onOpenTask }: Props) {
  const { community } = useAuth();
  const { width } = useWindowDimensions();
  const isTech = community?.slug?.toLowerCase() === 'tech';
  const accent = hiveAccent(community);
  const palette = accentPalette(accent);
  const activeBg = isTech ? '#011F46' : '#313130';
  const activeBorder = isTech ? hiveOnDark('tech') : '#BD9348';
  const activeText = '#FFFFFF';
  const wideBoard = width >= 960;

  const [audience, setAudience] = useState<TaskAudience>('team');
  const [view, setView] = useState<TaskView>('board');
  const [dueFilter, setDueFilter] = useState<DueFilter>('all');
  const [selectedOwner, setSelectedOwner] = useState<string | null>(null);
  const [leftRailOpen, setLeftRailOpen] = useState(false);
  const [rightRailOpen, setRightRailOpen] = useState(false);

  const memberOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const id of Object.keys(memberNames)) ids.add(id);
    for (const t of tasks) if (t.ownerId) ids.add(t.ownerId);
    return [...ids].map((id) => ({
      id,
      label: shortMemberName(memberNames[id] ?? (id === memberId ? 'Me' : 'Member')),
      tone: toneForOwner(id),
    }));
  }, [memberNames, tasks, memberId]);

  const audienceTasks = useMemo(() => visibleHiveTasks(tasks, audience, memberId), [tasks, audience, memberId]);
  const visible = useMemo(() => {
    return audienceTasks.filter((task) => {
      if (selectedOwner && task.ownerId !== selectedOwner) return false;
      if (dueFilter === 'dated' && !task.dueDay) return false;
      return true;
    });
  }, [audienceTasks, selectedOwner, dueFilter]);

  const waitingPlannedTasks = useMemo(
    () => visible.filter((t) => t.status === 'planned' || t.status === 'waiting'),
    [visible],
  );
  const todoTasks = useMemo(() => visible.filter((t) => t.status === 'open'), [visible]);
  const inProgressTasks = useMemo(() => visible.filter((t) => t.status === 'in_progress'), [visible]);
  const blockedTasks = useMemo(() => visible.filter((t) => t.status === 'blocked'), [visible]);
  const doneTasks = useMemo(() => visible.filter((t) => t.status === 'done'), [visible]);

  const renderCard = (task: HiveTask, showStatusPill = false) => {
    const meta = STATUS_META[task.status];
    const ownerTone = toneForOwner(task.ownerId);
    const ownerLabel = task.ownerId
      ? shortMemberName(memberNames[task.ownerId] ?? (task.ownerId === memberId ? 'You' : 'HIVE member'))
      : 'Unassigned';

    return (
      <Pressable
        key={task.taskId}
        accessibilityRole="button"
        onPress={() => onOpenTask(task.taskId)}
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 12,
          borderWidth: 1,
          borderColor: '#E6DEC9',
          borderLeftWidth: 4,
          borderLeftColor: isTech && task.status === 'open' ? '#2F82C2' : meta.stripe,
          padding: 13,
          gap: 8,
          shadowColor: '#2B2418',
          shadowOpacity: 0.05,
          shadowRadius: 6,
          shadowOffset: { width: 0, height: 2 },
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: ownerTone.bg,
              borderRadius: 999,
              paddingHorizontal: 9,
              paddingVertical: 3,
            }}
          >
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ownerTone.dot }} />
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, color: ownerTone.ink }}>{ownerLabel}</Text>
          </View>
          {(showStatusPill || task.status === 'in_progress' || task.status === 'blocked') && (
            <View style={{ backgroundColor: meta.badgeBg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 10, letterSpacing: 0.4, color: meta.badgeInk }}>
                {meta.label.toUpperCase()}
              </Text>
            </View>
          )}
        </View>

        <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 15, lineHeight: 20, color: '#24211D' }}>
          {task.title}
        </Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {task.dueDay ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                backgroundColor: isTech ? '#EBF3FA' : '#FAF3E1',
                borderRadius: 6,
                paddingHorizontal: 8,
                paddingVertical: 3,
              }}
            >
              <Ionicons name="calendar-outline" size={12} color={isTech ? '#011F46' : '#7A5615'} />
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 11, color: isTech ? '#011F46' : '#7A5615' }}>
                Due {formatDateMedium(task.dueDay)}
              </Text>
            </View>
          ) : (
            <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 11, color: '#8A816E' }}>No due date</Text>
          )}
        </View>
      </Pressable>
    );
  };

  const renderColumn = (opts: {
    key: string;
    title: string;
    icon: keyof typeof Ionicons.glyphMap;
    bg: string;
    border: string;
    emptyText: string;
    items: HiveTask[];
    showStatusPill?: boolean;
    onCollapse?: () => void;
  }) => (
    <View
      key={opts.key}
      style={{
        flex: wideBoard ? 1 : undefined,
        minWidth: wideBoard ? 220 : undefined,
        backgroundColor: opts.bg,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: opts.border,
        padding: 14,
        gap: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}>
          <Ionicons name={opts.icon} size={15} color="#4A4235" />
          <Text accessibilityRole="header" style={{ fontFamily: 'Lato_700Bold', fontSize: 14, color: '#2B261F' }}>
            {opts.title}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View
            style={{
              minWidth: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: 'rgba(255,255,255,0.85)',
              borderWidth: 1,
              borderColor: opts.border,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 6,
            }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: '#4A4235' }}>{opts.items.length}</Text>
          </View>
          {opts.onCollapse && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Collapse ${opts.title}`}
              onPress={opts.onCollapse}
              style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.75)' }}
            >
              <Ionicons name="chevron-back" size={14} color="#4A4235" />
            </Pressable>
          )}
        </View>
      </View>

      {opts.items.length === 0 ? (
        <View style={{ paddingVertical: 14 }}>
          <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 13, color: '#787060' }}>{opts.emptyText}</Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>{opts.items.map((t) => renderCard(t, opts.showStatusPill))}</View>
      )}
    </View>
  );

  const renderCollapsedRail = (opts: {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    count: number;
    bg: string;
    border: string;
    onExpand: () => void;
  }) => {
    if (!wideBoard) {
      return (
        <Pressable
          accessibilityRole="button"
          onPress={opts.onExpand}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: opts.bg,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: opts.border,
            paddingHorizontal: 14,
            minHeight: 46,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name={opts.icon} size={15} color="#4A4235" />
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 14, color: '#313130' }}>{opts.label}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ minWidth: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
              <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: '#4A4235' }}>{opts.count}</Text>
            </View>
            <Ionicons name="chevron-down" size={16} color="#4A4235" />
          </View>
        </Pressable>
      );
    }
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Expand ${opts.label} (${opts.count})`}
        onPress={opts.onExpand}
        style={{
          width: 52,
          minHeight: 280,
          backgroundColor: opts.bg,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: opts.border,
          paddingVertical: 14,
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 12,
        }}
      >
        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: opts.border, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-forward" size={13} color="#4A4235" />
        </View>
        <Ionicons name={opts.icon} size={16} color="#5A5143" />
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: 'Lato_700Bold',
              fontSize: 12,
              color: '#4A4235',
              transform: [{ rotate: '90deg' }],
              width: 110,
              textAlign: 'center',
            }}
          >
            {opts.label}
          </Text>
        </View>
        <View style={{ minWidth: 26, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: opts.border, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
          <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: '#4A4235' }}>{opts.count}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 32, gap: 14, maxWidth: 1240, width: '100%', alignSelf: 'center' }}>
      {/* Unified toolbar row (Team|Mine · Board|List|Calendar · All|Due soon · Refresh) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          {/* Team | Mine segmented pill */}
          <View style={{ flexDirection: 'row', backgroundColor: '#ECE6D6', borderRadius: 10, padding: 3, borderWidth: 1, borderColor: '#DED6C1' }}>
            {(['team', 'mine'] as const).map((value) => {
              const active = audience === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => {
                    setAudience(value);
                    if (value === 'mine') setSelectedOwner(null);
                  }}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 14,
                    justifyContent: 'center',
                    borderRadius: 8,
                    backgroundColor: active ? activeBg : 'transparent',
                  }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: active ? activeText : '#4A4235' }}>
                    {value === 'team' ? 'Team' : 'Mine'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Board | List | Calendar segmented pill */}
          <View style={{ flexDirection: 'row', backgroundColor: '#ECE6D6', borderRadius: 10, padding: 3, borderWidth: 1, borderColor: '#DED6C1' }}>
            {(['board', 'list', 'calendar'] as const).map((value) => {
              const active = view === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => setView(value)}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 14,
                    justifyContent: 'center',
                    borderRadius: 8,
                    backgroundColor: active ? activeBg : 'transparent',
                  }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: active ? activeText : '#4A4235' }}>
                    {value[0].toUpperCase() + value.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* All work | Due dates segmented pill */}
          <View style={{ flexDirection: 'row', backgroundColor: '#ECE6D6', borderRadius: 10, padding: 3, borderWidth: 1, borderColor: '#DED6C1' }}>
            {([
              ['all', 'All work'],
              ['dated', 'With due date'],
            ] as const).map(([value, label]) => {
              const active = dueFilter === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  onPress={() => setDueFilter(value)}
                  style={{
                    minHeight: 38,
                    paddingHorizontal: 12,
                    justifyContent: 'center',
                    borderRadius: 8,
                    backgroundColor: active ? activeBg : 'transparent',
                  }}
                >
                  <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 13, color: active ? activeText : '#4A4235' }}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Loaded timestamp + circular Refresh button */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {loadedAt && (
            <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 12, color: '#787060' }}>
              {formatLoadedClock(loadedAt)}
            </Text>
          )}
          {onRefresh && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Refresh tasks"
              onPress={onRefresh}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: '#FFFDF8',
                borderWidth: 1,
                borderColor: '#DED6C1',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="refresh-outline" size={18} color="#4A4235" />
            </Pressable>
          )}
        </View>
      </View>

      {/* Member filter pills (Team view) */}
      {audience === 'team' && memberOptions.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selectedOwner === null }}
            onPress={() => setSelectedOwner(null)}
            style={{
              minHeight: 34,
              paddingHorizontal: 13,
              justifyContent: 'center',
              borderRadius: 999,
              backgroundColor: selectedOwner === null ? (isTech ? '#E6F0FA' : '#F6EBC8') : '#FFFDF8',
              borderWidth: 1.5,
              borderColor: selectedOwner === null ? activeBorder : '#DDD5C2',
            }}
          >
            <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: selectedOwner === null ? (isTech ? '#011F46' : '#5E4210') : '#5B5346' }}>
              Everyone ({audienceTasks.length})
            </Text>
          </Pressable>
          {memberOptions.map((member) => {
            const active = selectedOwner === member.id;
            return (
              <Pressable
                key={member.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setSelectedOwner(active ? null : member.id)}
                style={{
                  minHeight: 34,
                  paddingHorizontal: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  borderRadius: 999,
                  backgroundColor: active ? member.tone.bg : '#FFFDF8',
                  borderWidth: 1.5,
                  borderColor: active ? member.tone.dot : member.tone.border,
                }}
              >
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: member.tone.dot }} />
                <Text style={{ fontFamily: 'Lato_700Bold', fontSize: 12, color: member.tone.ink }}>
                  {member.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {/* Empty state if zero visible tasks */}
      {!visible.length && (
        <View style={{ padding: 24, borderRadius: 14, backgroundColor: '#FFFDF8', borderWidth: 1, borderColor: palette.line(0.45) }}>
          <Text style={{ fontFamily: 'Lato_400Regular', fontSize: 14, color: '#5F5648' }}>
            {audience === 'mine' ? 'No tasks assigned to you.' : 'No team tasks match this filter.'}
          </Text>
        </View>
      )}

      {/* View body */}
      {view === 'calendar' ? (
        <TaskCalendar tasks={visible} onOpenTask={onOpenTask} />
      ) : view === 'list' ? (
        <View style={{ gap: 10 }}>
          {visible.map((task) => renderCard(task, true))}
        </View>
      ) : (
        /* Whelan/Galaxy Kanban: Left collapsible Planned & Waiting rail · 3 tinted center columns · Right collapsible Done rail */
        <View style={{ flexDirection: wideBoard ? 'row' : 'column', alignItems: wideBoard ? 'flex-start' : 'stretch', gap: 12 }}>
          {leftRailOpen
            ? renderColumn({
                key: 'waiting-planned',
                title: 'Planned & Waiting',
                icon: 'time-outline',
                bg: '#F3EFE4',
                border: '#DFD7C4',
                emptyText: 'Nothing planned or waiting.',
                items: waitingPlannedTasks,
                showStatusPill: true,
                onCollapse: () => setLeftRailOpen(false),
              })
            : renderCollapsedRail({
                label: 'Waiting',
                icon: 'time-outline',
                count: waitingPlannedTasks.length,
                bg: '#F2EEE2',
                border: '#DFD7C4',
                onExpand: () => setLeftRailOpen(true),
              })}

          {renderColumn({
            key: 'open',
            title: 'To do',
            icon: 'arrow-forward-circle-outline',
            bg: isTech ? '#EFF4F9' : '#F4EFE1',
            border: isTech ? '#CFDCE9' : '#E2D8BF',
            emptyText: 'All caught up on next actions.',
            items: todoTasks,
          })}

          {renderColumn({
            key: 'in_progress',
            title: 'In progress',
            icon: 'trending-up-outline',
            bg: '#EAF2F8',
            border: '#C9DDEA',
            emptyText: 'Move a task here when you start.',
            items: inProgressTasks,
          })}

          {renderColumn({
            key: 'blocked',
            title: 'Blocked',
            icon: 'flag-outline',
            bg: '#F7ECE8',
            border: '#E5CFC7',
            emptyText: 'No blockers or open decisions.',
            items: blockedTasks,
          })}

          {rightRailOpen
            ? renderColumn({
                key: 'done',
                title: 'Done',
                icon: 'checkmark-circle-outline',
                bg: '#EAF3EC',
                border: '#C7DFCC',
                emptyText: 'Completed tasks appear here.',
                items: doneTasks,
                onCollapse: () => setRightRailOpen(false),
              })
            : renderCollapsedRail({
                label: 'Done',
                icon: 'checkmark-circle-outline',
                count: doneTasks.length,
                bg: '#EEF4EF',
                border: '#CFDDCF',
                onExpand: () => setRightRailOpen(true),
              })}
        </View>
      )}
    </ScrollView>
  );
}
