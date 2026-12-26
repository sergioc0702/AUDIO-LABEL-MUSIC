import TrackPlayer, { Event, State } from 'react-native-track-player';
import { refreshWidget, storeProgress } from '../../native/musicLibrary';
import { handlePlaybackFailure, resetPlaybackFailures } from './playbackErrors';
import {
  jumpSeconds,
  skipToNextPlayerTrack,
  skipToPreviousPlayerTrack,
} from './player';
import { onBackgroundShuffle } from './remoteShuffle';
import {
  longAudioSeconds,
  rememberPosition,
  resumeIfLong,
} from './resumePositions';
import { listeningClock } from './listeningClock';
import { saveSession } from './session';
import { createProgressCheckpoint } from './progressCheckpoint';
import { checkSleepTimerDeadline, handleTrackFinished } from './sleepTimer';

const ignoreFailure = () => undefined;

export default async function PlaybackService() {
  const checkpoint = createProgressCheckpoint();
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  TrackPlayer.addEventListener(Event.RemoteStop, () => TrackPlayer.stop());
  TrackPlayer.addEventListener(Event.RemoteNext, () => skipToNextPlayerTrack());
  TrackPlayer.addEventListener(Event.RemotePrevious, () =>
    skipToPreviousPlayerTrack(),
  );
  TrackPlayer.addEventListener(Event.RemoteSeek, event =>
    TrackPlayer.seekTo(event.position),
  );
  TrackPlayer.addEventListener(Event.RemoteJumpForward, () =>
    TrackPlayer.seekBy(jumpSeconds),
  );
  TrackPlayer.addEventListener(Event.RemoteJumpBackward, () =>
    TrackPlayer.seekBy(-jumpSeconds),
  );
  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, event => {
    checkpoint.reset();
    refreshWidget();
    listeningClock.select(
      event.track?.id == null ? undefined : String(event.track.id),
    );
    if (event.lastTrack) {
      handleTrackFinished(event.lastPosition, event.lastTrack.duration).catch(
        ignoreFailure,
      );
      rememberPosition(
        String(event.lastTrack.id),
        event.lastPosition,
        event.lastTrack.duration,
      ).catch(ignoreFailure);
    }
    if (event.track) {
      resumeIfLong(String(event.track.id), event.track.duration).catch(
        ignoreFailure,
      );
    }
    saveSession().catch(ignoreFailure);
  });
  TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, event => {
    listeningClock.flush(false);
    checkSleepTimerDeadline().catch(ignoreFailure);
    // The widget only needs progress redraws while the screen is interactive.
    refreshWidget(true);
    if (!event.duration || event.duration >= longAudioSeconds) {
      TrackPlayer.getActiveTrack()
        .then(track =>
          track
            ? rememberPosition(String(track.id), event.position, track.duration)
            : undefined,
        )
        .catch(ignoreFailure);
    }
    if (checkpoint.shouldWrite(event.track, event.position)) {
      storeProgress(event.track, event.position).catch(() =>
        checkpoint.reset(),
      );
    }
  });
  TrackPlayer.addEventListener(Event.PlaybackState, event => {
    listeningClock.setPlaying(event.state === State.Playing);
    if (event.state === State.Paused) {
      checkpoint.reset();
      refreshWidget();
      saveSession().catch(ignoreFailure);
    }
    if (event.state === State.Playing) {
      refreshWidget();
      resetPlaybackFailures();
    }
  });
  onBackgroundShuffle();
  TrackPlayer.addEventListener(Event.PlaybackError, () => {
    handlePlaybackFailure().catch(ignoreFailure);
  });
}
