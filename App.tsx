import { useState } from 'react';
import { StatusBar, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { UpdatesProvider } from './src/features/updates/UpdatesContext';
import { UpdateBanner } from './src/features/updates/UpdateSettings';
import { PlayerPreferencesProvider } from './src/features/playerPreferences/PlayerPreferencesContext';
import { TabBar } from './src/navigation/TabBar';
import { MiniPlayer } from './src/player/window/MiniPlayer';
import { PlaybackProgressProvider } from './src/player/controls/PlaybackProgress';
import { PlaybackWindow } from './src/player/window/PlaybackWindow';
import { PaletteSheet, ThemeSheet } from './src/player/sheets';
import {
  AddToPlaylistSheet,
  PlaylistDialogs,
  PlaylistTrackPicker,
} from './src/player/dialogs/PlaylistDialogs';
import { TrackMenu } from './src/player/dialogs/TrackMenu';
import { CollectionScreen } from './src/screens/library/CollectionScreen';
import { ListeningScreen } from './src/screens/listening/ListeningScreen';
import { HomeScreen } from './src/screens/home/HomeScreen';
import { SelectionBar } from './src/screens/library/SelectionBar';
import {
  CrossfadeSheet,
  EditTrackDialog,
  FoldersSheet,
} from './src/screens/settings/SettingsSheets';
import { LibraryScreen } from './src/screens/library/LibraryScreen';
import { SearchScreen } from './src/screens/search/SearchScreen';
import { SettingsScreen } from './src/screens/settings/SettingsScreen';
import { AppProvider, useApp, type Tab } from './src/state/AppContext';
import { createStyles, useColors } from './src/theme/theme';
import { Snackbar } from './src/ui/Snackbar';

function Screens() {
  // Keep the query while a collection replaces the search tab's content.
  const [searchQuery, setSearchQuery] = useState('');
  const styles = useStyles();
  const { nav } = useApp();
  return (
    <View style={styles.screens}>
      {nav.route?.name === 'collection' ? (
        <CollectionScreen collection={nav.route.ref} />
      ) : nav.route?.name === 'settings' ? (
        <SettingsScreen />
      ) : nav.route?.name === 'stats' || nav.route?.name === 'smart' ? (
        <ListeningScreen stats={nav.route.name === 'stats'} />
      ) : nav.tab === 'home' ? (
        <HomeScreen />
      ) : nav.tab === 'search' ? (
        <SearchScreen query={searchQuery} setQuery={setSearchQuery} />
      ) : (
        <LibraryScreen />
      )}
    </View>
  );
}

function AppContent() {
  const styles = useStyles();
  const { colors } = useColors();
  const { music } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.app}>
      <StatusBar barStyle={colors.isLight ? 'dark-content' : 'light-content'} />
      <Screens />
      <View style={[styles.statusBar, { height: insets.top }]} />
      <SelectionBar />
      <UpdateBanner />
      <MiniPlayer />
      <TabBar />
      <Snackbar
        bottom={insets.bottom + (music.currentTrack ? 140 : 76)}
        placement="app"
      />
      <PlaybackWindow />
      <ThemeSheet />
      <PaletteSheet />
      <CrossfadeSheet />
      <FoldersSheet />
      <EditTrackDialog />
      <TrackMenu />
      <AddToPlaylistSheet />
      <PlaylistTrackPicker />
      <PlaylistDialogs />
    </View>
  );
}

export default function App({
  initialScreen = 'home',
}: {
  initialScreen?: Tab;
}) {
  return (
    <GestureHandlerRootView>
      <SafeAreaProvider>
        <AppProvider initialTab={initialScreen}>
          <PlayerPreferencesProvider>
            <PlaybackProgressProvider>
              <UpdatesProvider>
                <AppContent />
              </UpdatesProvider>
            </PlaybackProgressProvider>
          </PlayerPreferencesProvider>
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const useStyles = createStyles(colors => ({
  app: { backgroundColor: colors.background, flex: 1 },
  screens: { flex: 1 },
  statusBar: {
    backgroundColor: colors.background,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
}));
