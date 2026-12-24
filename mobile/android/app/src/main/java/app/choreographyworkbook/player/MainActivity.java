package app.choreographyworkbook.player;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;
import com.streamingidiot.sidance.SIDanceFolderPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SIDanceFolderPlugin.class);   // the shared SI Dance Files folder (si-files.js)
        super.onCreate(savedInstanceState);
    }
}
