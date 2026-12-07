package ar.sek.app;

import android.content.Intent;
import android.os.Bundle;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

/**
 * La app: la misma web de SEK adentro (Capacitor), más el plugin «Sek» (widgets, accesos directos y actualización).
 * Un acceso directo o un toque en el widget llega con el extra «ruta» («vaso», «dejo-celu», «batalla», «revision»).
 */
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(SekPlugin.class);
        super.onCreate(savedInstanceState);
        guardarRuta(getIntent());
        // Por las dudas (reinicio sin aviso, actualización): vuelve a programar las alarmas reales que faltan.
        Alarmas.reprogramarTodas(this);
        esconderBotones();
    }

    /** 0.53 (pedido de Navil): esconde los botones de abajo (atrás, inicio, apps); la barra de arriba queda.
     *  Deslizando desde el borde de abajo aparecen un rato y se vuelven a esconder solos. */
    private void esconderBotones() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.navigationBars());
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) esconderBotones();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        guardarRuta(intent);
        // La app ya estaba abierta: se le avisa a la web para que lo atienda ya.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript("window.dispatchEvent(new Event('sek-atajo'))", null));
        }
    }

    private void guardarRuta(Intent intent) {
        if (intent == null) return;
        String ruta = intent.getStringExtra("ruta");
        if (ruta != null && !ruta.isEmpty()) {
            Datos.prefs(this).edit().putString(Datos.CLAVE_RUTA, ruta).apply();
            intent.removeExtra("ruta");
        }
    }
}
