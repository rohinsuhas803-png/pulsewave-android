package com.pulsewave.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugin: must be registered before super.onCreate() so the bridge knows about it.
        registerPlugin(PulseWavePlaybackPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onPause() {
        super.onPause();
        // Android pauses web-view media and timers when the activity goes to the background. While the playback service is
        // active, keep the view running so the <audio> element and the player's JS keep working (verify on device).
        if (PulseWavePlaybackService.isActive() && getBridge() != null) {
            getBridge().getWebView().onResume();
            getBridge().getWebView().resumeTimers();
        }
    }
}
