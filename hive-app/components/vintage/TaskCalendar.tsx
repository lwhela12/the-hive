import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatDateMedium } from '../../lib/dateUtils';
import { useAuth } from '../../lib/hooks/useAuth';
import { taskCalendarMonth, type HiveTask } from '../../lib/hiveTaskView';

const cell = { width: '14.2857%' as const, minHeight: 46, padding: 3 };

export function TaskCalendar({ tasks, onOpenTask }: { tasks: HiveTask[]; onOpenTask: (id: string) => void }) {
  const { community } = useAuth();
  const isTech = community?.slug?.toLowerCase() === 'tech';
  const now = new Date();
  const [monthIndex, setMonthIndex] = useState(() =>
    process.env.EXPO_PUBLIC_HIVE_VINTAGE === '2027'
      ? Math.max(2027 * 12, now.getFullYear() * 12 + now.getMonth())
      : now.getFullYear() * 12 + now.getMonth(),
  );
  const year = Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  const [selected, setSelected] = useState<string | null>(null);
  const cells = useMemo(() => taskCalendarMonth(year, month), [year, month]);
  const heading = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month, 1)),
  );
  const chosen = selected ? tasks.filter((task) => task.dueDay === selected) : [];
  const undated = tasks.filter((task) => !task.dueDay);

  const card = (task: HiveTask) => (
    <Pressable
      key={task.taskId}
      accessibilityRole="button"
      onPress={() => onOpenTask(task.taskId)}
      style={{
        minHeight: 44,
        padding: 12,
        backgroundColor: '#FFFFFF',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#E5DCC6',
      }}
    >
      <Text style={{ fontFamily: 'Lato_700Bold', color: '#24211D' }}>{task.title}</Text>
    </Pressable>
  );

  return (
    <View style={{ gap: 14 }}>
      <View
        style={{
          backgroundColor: '#FFFDF8',
          borderRadius: 16,
          borderWidth: 1,
          borderColor: '#E5DCC6',
          padding: 16,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={() => {
              setMonthIndex((i) => Math.max(12000, i - 1));
              setSelected(null);
            }}
            style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}
          >
            <Text style={{ fontSize: 18, color: '#313130' }}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={{ fontFamily: 'LibreBaskerville_700Bold', fontSize: 17, color: '#313130' }}>
            {heading}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={() => {
              setMonthIndex((i) => Math.min(119999, i + 1));
              setSelected(null);
            }}
            style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}
          >
            <Text style={{ fontSize: 18, color: '#313130' }}>›</Text>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row' }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <Text key={day} style={{ ...cell, minHeight: 28, textAlign: 'center', fontFamily: 'Lato_700Bold', fontSize: 12, color: '#6C5A3B' }}>
              {day}
            </Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((item) =>
            item.day ? (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityLabel={`${item.day}, ${tasks.filter((task) => task.dueDay === item.day).length} tasks`}
                accessibilityState={{ selected: selected === item.day }}
                onPress={() => setSelected(item.day)}
                style={{
                  ...cell,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor:
                    selected === item.day
                      ? isTech
                        ? '#DCEBFA'
                        : '#EEDCB0'
                      : tasks.some((task) => task.dueDay === item.day)
                        ? isTech
                          ? '#EFF6FC'
                          : '#FAF3DF'
                        : 'transparent',
                  borderRadius: 10,
                }}
              >
                <Text style={{ fontFamily: 'Lato_700Bold', color: '#313130' }}>{Number(item.day.slice(-2))}</Text>
                {tasks.some((task) => task.dueDay === item.day) && (
                  <Text style={{ color: isTech ? '#2F82C2' : '#BD9348', lineHeight: 12 }}>•</Text>
                )}
              </Pressable>
            ) : (
              <View key={item.key} style={cell} />
            ),
          )}
        </View>
      </View>

      {selected && (
        <View style={{ backgroundColor: '#FFFDF8', borderRadius: 14, borderWidth: 1, borderColor: '#E5DCC6', padding: 16, gap: 8 }}>
          <Text accessibilityRole="header" style={{ fontFamily: 'Lato_700Bold', fontSize: 15, color: '#313130' }}>
            {formatDateMedium(selected)}
          </Text>
          {chosen.length ? chosen.map(card) : <Text style={{ color: '#787060' }}>No tasks due.</Text>}
        </View>
      )}

      {undated.length > 0 && (
        <View style={{ backgroundColor: '#F3EFE4', borderRadius: 14, borderWidth: 1, borderColor: '#DFD7C4', padding: 16, gap: 8 }}>
          <Text accessibilityRole="header" style={{ fontFamily: 'Lato_700Bold', fontSize: 15, color: '#313130' }}>
            No due date ({undated.length})
          </Text>
          {undated.map(card)}
        </View>
      )}
    </View>
  );
}
