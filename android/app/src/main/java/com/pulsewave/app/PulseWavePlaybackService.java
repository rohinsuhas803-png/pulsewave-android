package com.pulsewave.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import androidx.media.session.MediaButtonReceiver;

import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Foreground service with a MediaSession + media notification (lock screen, notification shade, headset keys).
 * It keeps the app process alive and gives the OS a playback controller while the screen is off or the app is in the background.
 * Audio itself still plays in the web view's <audio> element; this service only mirrors its state and forwards controls back to it.
 */
public class PulseWavePlaybackService extends Service {
    private static final String CHANNEL_ID = "pulsewave_playback";
    private static final int NOTIFICATION_ID = 4242;
    private static final long WAKE_LOCK_MS = 4L * 60 * 60 * 1000; // re-armed on every state update while playing

    // Shared state: written by the plugin before/while the service runs, read whenever the notification or session refreshes.
    private static volatile String title = "PulseWave", artist = "", album = "PulseWave", artworkUrl = "";
    private static volatile long durationMs = 0, positionMs = 0;
    private static volatile boolean playing = false;
    private static volatile Bitmap artwork = null;
    private static volatile PulseWavePlaybackService instance = null;

    private MediaSessionCompat session;
    private PowerManager.WakeLock wakeLock;
    private final Handler main = new Handler(Looper.getMainLooper());

    public static boolean isActive() { return instance != null && playing; }

    // ---- called from the plugin ----
    public static void setMetadata(String t, String a, String al, String art, long dur) {
        title = t == null || t.isEmpty() ? "PulseWave" : t;
        artist = a == null ? "" : a;
        album = al == null || al.isEmpty() ? "PulseWave" : al;
        durationMs = Math.max(0, dur);
        if (art == null) art = "";
        if (!art.equals(artworkUrl)) {
            artworkUrl = art;
            artwork = null;
            fetchArtwork(art);
        }
        refresh();
    }

    public static void setState(boolean isPlaying, long position, long duration) {
        playing = isPlaying;
        positionMs = Math.max(0, position);
        if (duration > 0) durationMs = duration;
        refresh();
    }

    public static void shutdown(Context ctx) {
        playing = false;
        if (instance != null) instance.stopPlayback();
        ctx.stopService(new Intent(ctx, PulseWavePlaybackService.class));
    }

    private static void refresh() {
        PulseWavePlaybackService s = instance;
        if (s != null) s.main.post(s::applyState);
    }

    // Artwork is downloaded off the main thread; only https covers are fetched (app-local images can't be reached from the service).
    private static void fetchArtwork(final String url) {
        if (url == null || !url.startsWith("https://")) return;
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(5000);
                c.setReadTimeout(5000);
                try (InputStream in = c.getInputStream()) {
                    Bitmap b = BitmapFactory.decodeStream(in);
                    if (b != null && url.equals(artworkUrl)) {
                        artwork = b;
                        refresh();
                    }
                }
            } catch (Exception ignored) {
                // no artwork is fine: the notification still works
            }
        }).start();
    }

    // ---- service lifecycle ----
    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        createChannel();
        session = new MediaSessionCompat(this, "PulseWave");
        session.setFlags(MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS | MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS);
        session.setCallback(new MediaSessionCompat.Callback() {
            @Override public void onPlay() { PulseWavePlaybackPlugin.emit("play", -1); }
            @Override public void onPause() { PulseWavePlaybackPlugin.emit("pause", -1); }
            @Override public void onSkipToNext() { PulseWavePlaybackPlugin.emit("nexttrack", -1); }
            @Override public void onSkipToPrevious() { PulseWavePlaybackPlugin.emit("previoustrack", -1); }
            @Override public void onSeekTo(long pos) { PulseWavePlaybackPlugin.emit("seekto", pos); }
            @Override public void onStop() { PulseWavePlaybackPlugin.emit("stop", -1); }
        });
        session.setActive(true);
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "PulseWave:playback");
        startAsForeground(buildNotification());
        applyState();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Must call startForeground promptly after startForegroundService(); onCreate already did.
        startAsForeground(buildNotification());
        return START_NOT_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // The user swiped the app away: the web view (and its <audio> element) is destroyed with the activity, so playback ends here.
        stopPlayback();
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public void onDestroy() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        if (session != null) { session.setActive(false); session.release(); }
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) { return null; }

    private void stopPlayback() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE); else stopForeground(true);
    }

    // ---- state -> session + notification ----
    private void applyState() {
        if (session == null) return;
        long actions = PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_PLAY_PAUSE
                | PlaybackStateCompat.ACTION_SKIP_TO_NEXT | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
                | PlaybackStateCompat.ACTION_SEEK_TO | PlaybackStateCompat.ACTION_STOP;
        session.setPlaybackState(new PlaybackStateCompat.Builder()
                .setActions(actions)
                .setState(playing ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED, positionMs, playing ? 1f : 0f)
                .build());
        MediaMetadataCompat.Builder m = new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs);
        Bitmap art = artwork;
        if (art != null) m.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        session.setMetadata(m.build());

        if (wakeLock != null) {
            if (playing && !wakeLock.isHeld()) wakeLock.acquire(WAKE_LOCK_MS);
            else if (!playing && wakeLock.isHeld()) wakeLock.release();
        }
        startAsForeground(buildNotification());
    }

    private void startAsForeground(Notification n) {
        if (Build.VERSION.SDK_INT >= 29) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NOTIFICATION_ID, n);
    }

    private PendingIntent button(long action) {
        return MediaButtonReceiver.buildMediaButtonPendingIntent(this, action);
    }

    private Notification buildNotification() {
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent contentIntent = open == null ? null : PendingIntent.getActivity(this, 0, open,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(title)
                .setContentText(artist)
                .setSubText(album)
                .setLargeIcon(artwork)
                .setContentIntent(contentIntent)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true)
                .setOngoing(playing)
                .setShowWhen(false)
                .setCategory(NotificationCompat.CATEGORY_TRANSPORT)
                .addAction(android.R.drawable.ic_media_previous, "Previous",
                        button(PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS))
                .addAction(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        playing ? "Pause" : "Play",
                        button(PlaybackStateCompat.ACTION_PLAY_PAUSE))
                .addAction(android.R.drawable.ic_media_next, "Next",
                        button(PlaybackStateCompat.ACTION_SKIP_TO_NEXT));
        MediaStyle style = new MediaStyle().setShowActionsInCompactView(0, 1, 2);
        if (session != null) style.setMediaSession(session.getSessionToken());
        b.setStyle(style);
        return b.build();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL_ID) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "Playback", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Controls for the song that is playing");
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }
}
