import { insideStudio } from '../../lib/studioWorkspace';
import { STUDIO_SKIN } from '../../lib/pageSkin';
import { ScrollView, View } from 'react-native';
import { AppHeader } from '../../components/navigation';
import { SafeAreaView } from '../../components/ui/SafeArea';
import { MemberSurveys } from '../../components/surveys/MemberSurveys';
import { useAuth } from '../../lib/hooks/useAuth';

export default function Surveys() {
  const { communityId, community } = useAuth();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1 }}>
      <AppHeader title="Surveys" />
      <ScrollView style={{ backgroundColor: insideStudio ? STUDIO_SKIN.page : community?.slug === 'tech' ? '#e7edf3' : '#fbf1db' }} contentContainerStyle={{ padding: 18 }}>
        <View style={{ width: '100%', maxWidth: insideStudio ? 760 : 600, alignSelf: 'center', borderRadius: 20, padding: 20, backgroundColor: insideStudio ? STUDIO_SKIN.card : '#12192a',
          borderWidth: insideStudio ? 1 : 0, borderColor: STUDIO_SKIN.border }}>
          <MemberSurveys key={communityId} from="surveys" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
