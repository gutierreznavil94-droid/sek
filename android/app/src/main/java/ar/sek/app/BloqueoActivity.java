package ar.sek.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.VideoView;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * Pantalla de bloqueo de «Apps bloqueadas» (opción B que eligió Navil): el video del guerrero bajo la lluvia
 * de fondo, sello 封, «X está bloqueada», «Dudar es fracasar.», intentos de hoy, desde cuándo y qué falta.
 * El único botón (y «Atrás») lleva al inicio del celu.
 */
public class BloqueoActivity extends Activity {
    static final String EXTRA_PAQUETE = "paquete";
    static final String EXTRA_NOMBRE = "nombre";
    private static final String VIDEO = "public/m/temas/shinobi/fondos/lluvia.mp4";
    private static final String FOTO = "public/m/temas/shinobi/fondos/lluvia.jpg";
    private static final int ROJO = Color.parseColor("#C8102E");
    private static final int TINTA = Color.parseColor("#F1ECE4");
    private static final int FONDO = Color.parseColor("#121110");

    private VideoView video;
    private FrameLayout raiz;
    private TextView nombreV, intentosV, desdeV;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(FONDO);

        // Foto de respaldo mientras arranca el video.
        ImageView foto = new ImageView(this);
        foto.setScaleType(ImageView.ScaleType.CENTER_CROP);
        try (InputStream in = getAssets().open(FOTO)) {
            foto.setImageBitmap(android.graphics.BitmapFactory.decodeStream(in));
        } catch (Exception ignorado) { /* queda el fondo */ }
        raiz.addView(foto, new FrameLayout.LayoutParams(-1, -1));

        video = new VideoView(this);
        FrameLayout.LayoutParams lv = new FrameLayout.LayoutParams(-1, -1, Gravity.CENTER);
        raiz.addView(video, lv);

        // Oscurecido arriba y abajo para leer (y tapar la marca del video).
        View sombra = new View(this);
        sombra.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{0xEE121110, 0x88121110, 0x22121110, 0x55121110, 0xEE121110}));
        raiz.addView(sombra, new FrameLayout.LayoutParams(-1, -1));

        // Arriba: sello, nombre, frase.
        LinearLayout arriba = new LinearLayout(this);
        arriba.setOrientation(LinearLayout.VERTICAL);
        TextView sello = texto("封", 40, Color.WHITE, Typeface.SERIF, Typeface.BOLD);
        sello.setGravity(Gravity.CENTER);
        GradientDrawable fs = new GradientDrawable();
        fs.setColor(ROJO);
        fs.setCornerRadius(dp(12));
        sello.setBackground(fs);
        sello.setRotation(-4);
        sello.setElevation(dp(6));
        arriba.addView(sello, new LinearLayout.LayoutParams(dp(74), dp(74)));
        nombreV = texto("", 30, TINTA, Typeface.SERIF, Typeface.NORMAL);
        nombreV.setLetterSpacing(0.06f);
        LinearLayout.LayoutParams ln = new LinearLayout.LayoutParams(-1, -2);
        ln.topMargin = dp(16);
        arriba.addView(nombreV, ln);
        arriba.addView(texto("Dudar es fracasar.", 22, ROJO, Typeface.SERIF, Typeface.BOLD_ITALIC));
        FrameLayout.LayoutParams la = new FrameLayout.LayoutParams(-1, -2, Gravity.TOP);
        la.setMargins(dp(28), dp(70), dp(28), 0);
        raiz.addView(arriba, la);

        // Abajo: datos, nota y botón.
        LinearLayout abajo = new LinearLayout(this);
        abajo.setOrientation(LinearLayout.VERTICAL);
        intentosV = dato(abajo, "Intentos hoy");
        desdeV = dato(abajo, "Bloqueada desde");
        TextView nota = texto("Este intento quedó anotado. Para desbloquearla hacen falta tu contraseña y 2 h sin abrirla.",
                14, Color.parseColor("#CFC8BD"), Typeface.SANS_SERIF, Typeface.NORMAL);
        LinearLayout.LayoutParams lno = new LinearLayout.LayoutParams(-1, -2);
        lno.setMargins(0, dp(12), 0, dp(16));
        abajo.addView(nota, lno);
        TextView boton = texto("Volver al inicio", 18, TINTA, Typeface.SANS_SERIF, Typeface.BOLD);
        boton.setGravity(Gravity.CENTER);
        GradientDrawable fb = new GradientDrawable();
        fb.setColor(0xCC121110);
        fb.setCornerRadius(dp(14));
        fb.setStroke(dp(2), TINTA);
        boton.setBackground(fb);
        boton.setPadding(0, dp(16), 0, dp(16));
        boton.setOnClickListener((v) -> alInicio());
        abajo.addView(boton, new LinearLayout.LayoutParams(-1, -2));
        FrameLayout.LayoutParams lab = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM);
        lab.setMargins(dp(28), 0, dp(28), dp(44));
        raiz.addView(abajo, lab);

        setContentView(raiz);
        pintar(getIntent());
        arrancarVideo();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        pintar(i);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (video != null && !video.isPlaying()) video.start();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (video != null) video.pause();
    }

    /** «Atrás» también va al inicio (volver atrás sería volver a la app bloqueada). */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        alInicio();
    }

    private void alInicio() {
        Intent casa = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { startActivity(casa); } catch (Exception ignorado) { /* nada */ }
        finish();
        overridePendingTransition(0, 0);
    }

    private void pintar(Intent i) {
        String paquete = i.getStringExtra(EXTRA_PAQUETE);
        String nombre = i.getStringExtra(EXTRA_NOMBRE);
        nombreV.setText((nombre == null || nombre.isEmpty() ? "Esta app" : nombre) + " está bloqueada");
        int hoy = 0;
        long desde = 0;
        if (paquete != null) {
            hoy = Bloqueo.intentosDe(this, paquete).optInt("hoy", 0);
            JSONObject a = Bloqueo.app(this, paquete);
            if (a != null) desde = a.optLong("desde", 0);
        }
        intentosV.setText(String.valueOf(hoy));
        desdeV.setText(desde > 0 ? new SimpleDateFormat("d MMM", new Locale("es", "AR")).format(new Date(desde)).replace(".", "") : "—");
    }

    /** VideoView no lee de assets: se copia una vez a la caché. Se agranda para cubrir la pantalla (como «cover»). */
    private void arrancarVideo() {
        new Thread(() -> {
            File f = new File(getCacheDir(), "bloqueo-lluvia.mp4");
            try {
                if (!f.exists() || f.length() == 0) {
                    try (InputStream in = getAssets().open(VIDEO); OutputStream out = new FileOutputStream(f)) {
                        byte[] buf = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    }
                }
            } catch (Exception e) {
                return; // Queda la foto.
            }
            runOnUiThread(() -> {
                if (isFinishing()) return;
                video.setOnPreparedListener((MediaPlayer mp) -> {
                    mp.setLooping(true);
                    mp.setVolume(0f, 0f);
                    cubrir(mp.getVideoWidth(), mp.getVideoHeight());
                    video.start();
                });
                video.setOnErrorListener((mp, a, c) -> true);
                video.setVideoPath(f.getAbsolutePath());
            });
        }).start();
    }

    private void cubrir(int vw, int vh) {
        int w = raiz.getWidth(), h = raiz.getHeight();
        if (vw <= 0 || vh <= 0 || w <= 0 || h <= 0) return;
        float escala = Math.max((float) w / vw, (float) h / vh);
        ViewGroup.LayoutParams p = video.getLayoutParams();
        p.width = Math.round(vw * escala);
        p.height = Math.round(vh * escala);
        video.setLayoutParams(p);
    }

    private TextView dato(LinearLayout padre, String etiqueta) {
        LinearLayout fila = new LinearLayout(this);
        fila.setOrientation(LinearLayout.HORIZONTAL);
        fila.setPadding(0, dp(6), 0, dp(6));
        TextView e = texto(etiqueta, 14, TINTA, Typeface.SANS_SERIF, Typeface.NORMAL);
        fila.addView(e, new LinearLayout.LayoutParams(0, -2, 1f));
        TextView v = texto("", 14, TINTA, Typeface.SANS_SERIF, Typeface.BOLD);
        fila.addView(v);
        padre.addView(fila, new LinearLayout.LayoutParams(-1, -2));
        View raya = new View(this);
        raya.setBackgroundColor(0x22FFFFFF);
        padre.addView(raya, new LinearLayout.LayoutParams(-1, 1));
        return v;
    }

    private TextView texto(String t, int sp, int color, Typeface tf, int estilo) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        v.setTextColor(color);
        v.setTypeface(Typeface.create(tf, estilo));
        return v;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
