import { insideStudio } from '../../lib/studioWorkspace';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../lib/hooks/useAuth';
import { hiveAccent } from '../../lib/hiveBrand';
import { CHECK_INS_COMING_SOON_MESSAGE, checkInDisplayName, hasTailoredCheckIns, hasEndOfMonthCheckIn, getHalfwayShape, getSeasonCheckInKind, isEndOfMonthCheckInSurvey, isSurveyOnHomeToday, SEASON_CHECK_IN_EMOJI } from '../../lib/checkIns';
import { useSurveys, isMonthlyCheckInSurvey, type Survey } from '../../lib/hooks/useSurveys';
import { SurveyModal } from './SurveyModal';

export function MemberSurveys({ from }: { from: 'meetings' | 'surveys' }) {
  const compact = from === 'meetings';
  const { community, communityId, profile } = useAuth();
  const router = useRouter();
  const studioList = insideStudio && !compact;
  const tech = community?.slug === 'tech';
  const row = studioList ? {
    backgroundColor: tech ? '#E5EBF1' : '#F6ECD9', borderRadius: 14, gap: 12,
    flexDirection: 'row' as const, alignItems: 'center' as const, borderLeftWidth: 4, borderLeftColor: tech ? '#2F82C2' : '#CD9F45',
  } : {};
  const label = { fontFamily: 'Lato_700Bold', color: studioList ? '#241E2A' : 'rgba(255,255,255,0.85)',
    fontSize: compact ? 13 : 16, flexShrink: 1, flexGrow: studioList ? 1 : 0 };
  const { loading, error, refetch, availableSurveys, myResponses, submitResponse: submitSeasonSurvey } = useSurveys(communityId ?? undefined, profile?.id);
  const [activeSeasonSurvey, setActiveSeasonSurvey] = useState<Survey | null>(null);
  // The monthly check-in is INSIDE the Monthly Tune-up (its check-in step
  // submits the same survey), so on a HIVE with tailored check-ins it does not
  // get a chip of its own — two doors to one set of answers read as two chores
  // (Nat, 2026-08-19: "that seems redundant, right?"). Season check-ins and
  // anything else keep theirs.
  // wizard's filing cabinet as of 2026-08-28, so a chip pointing straight at it
  // would be the second of two doors to one set of answers — and the one that
  // skips the to-dos and HIVE Help on the way.
  const halfwayIsAWizard = getHalfwayShape(community)?.flow === 'tuneup';
  /**
   * The check-ins that need a chip of their own.
   *
   * The two merged ones have fixed pills above this list and must not appear
   * twice — which is exactly what happened the moment they went live: "Before
   * we meet" was drawn once as a pill and again as its own chip, on the same
   * row, three inches apart. They belong to no HIVE, which is the whole test.
   *
   * A HIVE's own check-in still gets a chip, and so does every season one.
   */
  const openCheckIns = availableSurveys.filter((s) =>
    isSurveyOnHomeToday(s, new Date())
    && s.community_id === communityId
    && !(hasTailoredCheckIns(community) && isMonthlyCheckInSurvey(s))
    && !(halfwayIsAWizard && isEndOfMonthCheckInSurvey(s, community)));

  return (
    <>
      <View
          style={{
            marginTop: compact ? 16 : 0,
            paddingTop: studioList ? 0 : 14,
            borderTopWidth: compact ? 1 : 0,
            borderTopColor: 'rgba(255,255,255,0.12)',
            flexDirection: compact ? 'row' : 'column',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          {hasTailoredCheckIns(community) ? (
            <>
              <Text
                style={{
                  fontFamily: 'Lato_700Bold', fontSize: 12, letterSpacing: 1.4,
                  textTransform: 'uppercase', color: 'rgba(255,255,255,0.85)',
                  width: '100%', marginBottom: 8,
                }}
              >
                Your check-ins
              </Text>
              {([
                { label: 'Before we meet', href: '/beforewemeet' },
                { label: 'End of the month', href: '/endofmonth' },
              ] as const).map((tool) => (
                <Pressable
                  key={tool.label} accessibilityRole="button" accessibilityLabel={tool.label}
                  onPress={() => router.push({
                    pathname: tool.href,
                    params: { from, hive: community?.slug ?? '' },
                  } as any)}
                  style={({ pressed }) => ({
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    borderRadius: 999,
                    paddingHorizontal: 14,
                    paddingVertical: 14,
                    ...row, opacity: pressed ? 0.7 : 1,
                  })}
                >
                  {studioList && <Ionicons name={tool.href === '/beforewemeet' ? 'calendar-outline' : 'checkmark-done-outline'} size={20} color="#443D4C" />}
                  <Text style={label}>{tool.label}</Text>
                  {studioList && <Ionicons name="chevron-forward" size={18} color="#443D4C" />}
                </Pressable>
              ))}
              {openCheckIns.map((survey) => {
                // Season check-ins wear their emoji; a HIVE's own check-in
                // just says its name, which is already written to be read.
                const kind = getSeasonCheckInKind(survey);
                return (
                  <Pressable
                    key={survey.id} accessibilityRole="button"
                    accessibilityLabel={kind ? survey.title : checkInDisplayName(survey.title)}
                    onPress={() => setActiveSeasonSurvey(survey)}
                    style={({ pressed }) => ({
                      backgroundColor: 'rgba(255,255,255,0.08)',
                      borderRadius: 999,
                      paddingHorizontal: 14,
                      paddingVertical: 14,
                      ...row, opacity: pressed ? 0.7 : 1,
                    })}
                  >
                    {studioList && <Ionicons name="clipboard-outline" size={20} color="#443D4C" />}
                    <Text style={label}>
                      {/* A season check-in keeps the name it was launched
                          under — "· Q3 2026" is the half that says WHICH
                          one. Everything else is the monthly pair, and
                          those have exactly two names (settled 2026-09-02);
                          this pill was still printing the row's internal
                          title, which is how "Halfway check-in" appeared on
                          a screen after the sweep that was meant to retire
                          that word. */}
                      {kind
                        ? studioList ? survey.title : `${SEASON_CHECK_IN_EMOJI[kind]} ${survey.title}`
                        : checkInDisplayName(survey.title)}
                    </Text>
                    {studioList && <Ionicons name="chevron-forward" size={18} color="#443D4C" />}
                  </Pressable>
                );
              })}
            </>
          ) : (
            // Not a button — the same sentence Admin shows, sitting where
            // plan instead of borrowing OG's rituals.
            <Text
              style={{
                fontFamily: 'Lato_400Regular',
                fontSize: 13,
                lineHeight: 19,
                color: 'rgba(255,255,255,0.55)',
                width: '100%',
              }}
            >
              {hasEndOfMonthCheckIn(community)
                ? 'These two check-ins have not been set up for this HIVE yet.'
                : CHECK_INS_COMING_SOON_MESSAGE}
            </Text>
          )}
      </View>
      {loading && <Text style={{ color: '#fff', paddingTop: 12 }}>Checking for surveys…</Text>}
      {error && <Pressable accessibilityRole="button" onPress={() => void refetch()}>
        <Text style={{ color: '#fff', paddingVertical: 18 }}>Couldn’t load surveys. Try again</Text>
      </Pressable>}
      {activeSeasonSurvey ? (
        <SurveyModal
          survey={activeSeasonSurvey}
          initialAnswers={myResponses.get(activeSeasonSurvey.id)?.answers}
          isEditingResponse={!!myResponses.get(activeSeasonSurvey.id)}
          hiveAccent={hiveAccent(community)}
          hiveSlug={community?.slug}
          onSubmit={(answers) => submitSeasonSurvey(activeSeasonSurvey.id, answers)}
          onClose={() => setActiveSeasonSurvey(null)}
        />
      ) : null}
    </>
  );
}
