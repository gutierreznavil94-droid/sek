package ar.sek.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * «Apps bloqueadas» (Juego → ⚙): apps que no se abren nunca. Al abrirlas, VigiaServicio pone encima BloqueoActivity
 * y anota el intento. Vive SOLO en Android (no en la base de SEK) para que «Empezar de cero» o pasar los datos
 * no lo borren. Para quitar una app hacen falta la contraseña Y 2 h sin intentos de abrir esa app.
 *
 * Prefs «sek_bloqueo»: apps = [{ paquete, nombre, desde }], hash + sal (PBKDF2), intentos = { paquete: { ultimo, dia, hoy } }.
 */
final class Bloqueo {
    static final String PREFS = "sek_bloqueo";
    static final long ESPERA_MS = 2L * 60 * 60 * 1000;
    private static final int VUELTAS = 20_000;

    private Bloqueo() {}

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static JSONArray apps(Context c) {
        try {
            return new JSONArray(prefs(c).getString("apps", "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    static Set<String> paquetes(Context c) {
        Set<String> r = new HashSet<>();
        JSONArray a = apps(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !o.optString("paquete").isEmpty()) r.add(o.optString("paquete"));
        }
        return r;
    }

    static boolean hayApps(Context c) {
        return apps(c).length() > 0;
    }

    static boolean tieneClave(Context c) {
        return !prefs(c).getString("hash", "").isEmpty();
    }

    static JSONObject app(Context c, String paquete) {
        JSONArray a = apps(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && paquete.equals(o.optString("paquete"))) return o;
        }
        return null;
    }

    private static JSONObject intentos(Context c) {
        try {
            return new JSONObject(prefs(c).getString("intentos", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static JSONObject intentosDe(Context c, String paquete) {
        JSONObject i = intentos(c).optJSONObject(paquete);
        JSONObject r = i == null ? new JSONObject() : i;
        // «hoy» vuelve a 0 al cambiar el día.
        if (!hoy().equals(r.optString("dia"))) {
            try { r.put("hoy", 0); } catch (Exception ignorado) { /* nada */ }
        }
        return r;
    }

    /** Anota un intento de abrir una app bloqueada. Devuelve cuántos van hoy. */
    static synchronized int registrarIntento(Context c, String paquete) {
        try {
            JSONObject todos = intentos(c);
            JSONObject i = todos.optJSONObject(paquete);
            if (i == null) i = new JSONObject();
            String dia = hoy();
            int hoy = dia.equals(i.optString("dia")) ? i.optInt("hoy", 0) : 0;
            i.put("ultimo", System.currentTimeMillis());
            i.put("dia", dia);
            i.put("hoy", hoy + 1);
            todos.put(paquete, i);
            prefs(c).edit().putString("intentos", todos.toString()).apply();
            return hoy + 1;
        } catch (Exception e) {
            return 1;
        }
    }

    /** Milisegundos que faltan para poder quitarla (0 = ya se puede). */
    static long falta(Context c, String paquete) {
        long ultimo = intentosDe(c, paquete).optLong("ultimo", 0);
        if (ultimo <= 0) return 0;
        return Math.max(0, ultimo + ESPERA_MS - System.currentTimeMillis());
    }

    /** Bloquear no pide nada (pero sí que haya contraseña, si no, nunca se podría quitar). */
    static synchronized String agregar(Context c, String paquete, String nombre) {
        if (!tieneClave(c)) return "sin-clave";
        if (paquete == null || paquete.isEmpty() || paquete.equals(c.getPackageName())) return "app";
        if (app(c, paquete) != null) return null;
        try {
            JSONArray a = apps(c);
            JSONObject o = new JSONObject();
            o.put("paquete", paquete);
            o.put("nombre", nombre == null || nombre.isEmpty() ? Vigia.nombreDe(c, paquete) : nombre);
            o.put("desde", System.currentTimeMillis());
            a.put(o);
            prefs(c).edit().putString("apps", a.toString()).apply();
        } catch (Exception e) {
            return "app";
        }
        Vigia.arrancarOParar(c);
        return null;
    }

    /** Quitar: contraseña bien y 2 h sin intentos. Devuelve null si se quitó, o el motivo: «clave», «espera», «app». */
    static synchronized String quitar(Context c, String paquete, String clave) {
        if (app(c, paquete) == null) return "app";
        if (!claveBien(c, clave)) return "clave";
        if (falta(c, paquete) > 0) return "espera";
        JSONArray a = apps(c), r = new JSONArray();
        for (int i = 0; i < a.length(); i++) {
            JSONObject o = a.optJSONObject(i);
            if (o != null && !paquete.equals(o.optString("paquete"))) r.put(o);
        }
        prefs(c).edit().putString("apps", r.toString()).apply();
        Vigia.arrancarOParar(c);
        return null;
    }

    /** Pone o cambia la contraseña. Si ya hay una, pide la actual. Sin mínimo de letras (solo no vacía). */
    static synchronized String ponerClave(Context c, String actual, String nueva) {
        if (nueva == null || nueva.isEmpty()) return "vacia";
        if (tieneClave(c) && !claveBien(c, actual)) return "clave";
        byte[] sal = new byte[16];
        new SecureRandom().nextBytes(sal);
        String hash = hash(nueva, sal);
        if (hash == null) return "error";
        prefs(c).edit().putString("sal", Base64.encodeToString(sal, Base64.NO_WRAP)).putString("hash", hash).apply();
        return null;
    }

    static boolean claveBien(Context c, String clave) {
        if (clave == null) return false;
        String guardado = prefs(c).getString("hash", "");
        String sal = prefs(c).getString("sal", "");
        if (guardado.isEmpty() || sal.isEmpty()) return false;
        String h = hash(clave, Base64.decode(sal, Base64.NO_WRAP));
        return h != null && MessageDigest.isEqual(h.getBytes(), guardado.getBytes());
    }

    private static String hash(String clave, byte[] sal) {
        try {
            PBEKeySpec spec = new PBEKeySpec(clave.toCharArray(), sal, VUELTAS, 256);
            byte[] h = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            return Base64.encodeToString(h, Base64.NO_WRAP);
        } catch (Exception e) {
            return null;
        }
    }

    /** Todo para la pantalla: apps con su último intento, intentos de hoy y lo que falta. */
    static JSONObject estado(Context c) {
        JSONObject r = new JSONObject();
        try {
            JSONArray a = apps(c), lista = new JSONArray();
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.optJSONObject(i);
                if (o == null) continue;
                String p = o.optString("paquete");
                JSONObject in = intentosDe(c, p);
                JSONObject x = new JSONObject();
                x.put("paquete", p);
                x.put("nombre", o.optString("nombre", p));
                x.put("desde", o.optLong("desde", 0));
                x.put("ultimo", in.optLong("ultimo", 0));
                x.put("hoy", in.optInt("hoy", 0));
                x.put("falta", falta(c, p));
                lista.put(x);
            }
            r.put("apps", lista);
            r.put("tieneClave", tieneClave(c));
            r.put("ahora", System.currentTimeMillis());
        } catch (Exception ignorado) {
            // Devuelve lo que haya.
        }
        return r;
    }

    static String hoy() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }
}
