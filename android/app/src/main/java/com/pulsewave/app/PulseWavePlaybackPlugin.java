package com.pulsewave.app;

import android.content.Intent;
import android.os.Build;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Bridge between the web player (src/lib/mediaSession.ts) and the native playback service.
 * JS -> native: start / stop / setMetadata / setState.   native -> JS: "mediaAction" events
 * (play, pause, nexttrack, previoustrack, seekto, stop) from the notification and lock screen.
 */
@CapacitorPlugin(name = "PulseWavePlayback")
public class PulseWavePlaybackPlugin extends Plugin {
    private static PulseWavePlaybackPlugin active;

    @Override
    public void load() {
        active = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (active == this) active = null;
    }

    @PluginMethod
    public void start(PluginCall call) {
        // Android 13+ needs notification permission to show the playback notification; ask once, playback works either way.
        if (Build.VERSION.SDK_INT >= 33 && getActivity() != null
                && ContextCompat.checkSelfPermission(getContext(), "android.permission.POST_NOTIFICATIONS") != 0) {
            ActivityCompat.requestPermissions(getActivity(), new String[]{"android.permission.POST_NOTIFICATIONS"}, 4711);
        }
        ContextCompat.startForegroundService(getContext(), new Intent(getContext(), PulseWavePlaybackService.class));
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        PulseWavePlaybackService.shutdown(getContext());
        call.resolve();
    }

    @PluginMethod
    public void setMetadata(PluginCall call) {
        PulseWavePlaybackService.setMetadata(
                call.getString("title", ""),
                call.getString("artist", ""),
                call.getString("album", ""),
                call.getString("artworkUrl", ""),
                call.getLong("durationMs", 0L));
        call.resolve();
    }

    @PluginMethod
    public void setState(PluginCall call) {
        PulseWavePlaybackService.setState(
                Boolean.TRUE.equals(call.getBoolean("playing", false)),
                call.getLong("positionMs", 0L),
                call.getLong("durationMs", 0L));
        call.resolve();
    }

    /** Called by the service when a notification or lock-screen control is pressed. */
    static void emit(String action, long seekMs) {
        PulseWavePlaybackPlugin p = active;
        if (p == null) return; // the web view is gone: nothing can handle the action
        JSObject data = new JSObject();
        data.put("action", action);
        if (seekMs >= 0) data.put("seekMs", seekMs);
        p.notifyListeners("mediaAction", data);
    }
}
