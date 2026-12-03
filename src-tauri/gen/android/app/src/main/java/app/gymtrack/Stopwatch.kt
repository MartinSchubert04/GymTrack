package app.gymtrack

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.text.SpannableString
import android.text.Spanned
import android.text.style.RelativeSizeSpan
import android.util.Log
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject
import java.lang.ref.WeakReference

/**
 * El cronometro como notificacion, como el reloj de Samsung: en "tiempo real" (Live Update), con
 * el tiempo grande (abajo Paused si esta en pausa) y botones a la vista para pausar o seguir, volver
 * a cero y seguir contando, o cancelarlo. La notificacion esta mientras el cronometro tenga
 * tiempo (andando o en pausa) y se va al cancelarlo o al hacer Reset.
 *
 * Android solo promueve a "tiempo real" las notificaciones con plantilla estandar (sin vista
 * propia), siempre en curso y con titulo. El reloj que Android cuenta solo va chiquito arriba,
 * asi que el tiempo va en el titulo y lo actualiza StopwatchService cada segundo mientras anda.
 * Por segundos: ninguna API publica deja que una app muestre centesimas corriendo.
 *
 * El estado ({since, acc}, igual que src/lib/stopwatch.svelte.ts) se guarda aca, en
 * SharedPreferences, porque los botones de la notificacion lo cambian con la app cerrada. El
 * WebView lo ve como window.GymTrackStopwatch: sync() cada vez que cambia en la app, state() al
 * abrir; si cambia desde la notificacion con la app abierta, avisa por window.__gtStopwatch.
 */
internal object Stopwatch {
  private const val PREFS = "stopwatch"
  private const val CHANNEL = "stopwatch"
  const val ID = 1
  const val TOGGLE = "app.gymtrack.stopwatch.TOGGLE"
  const val RESTART = "app.gymtrack.stopwatch.RESTART"
  const val CANCEL = "app.gymtrack.stopwatch.CANCEL"

  /** El WebView abierto, para avisarle de lo que se toca en la notificacion. */
  var webView: WeakReference<WebView>? = null

  /** {since, acc} en ms; since null si esta en pausa. null si nunca se guardo nada aca. */
  fun read(ctx: Context): JSONObject? {
    val p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    if (!p.contains("acc")) return null
    return JSONObject()
      .put("since", if (p.contains("since")) p.getLong("since", 0) else JSONObject.NULL)
      .put("acc", p.getLong("acc", 0))
  }

  fun write(ctx: Context, since: Long?, acc: Long) {
    val e = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putLong("acc", acc)
    if (since != null) e.putLong("since", since) else e.remove("since")
    e.apply()
  }

  private fun since(s: JSONObject?) = s?.takeIf { !it.isNull("since") }?.getLong("since")

  private fun acc(s: JSONObject?) = s?.optLong("acc", 0) ?: 0

  fun canNotify(ctx: Context) =
    Build.VERSION.SDK_INT < 33 || ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

  /**
   * Muestra, actualiza o saca la notificacion segun el estado guardado. Andando, la lleva
   * StopwatchService (que cambia el tiempo cada segundo); en pausa queda quieta, sin servicio.
   */
  fun show(ctx: Context) {
    val nm = ctx.getSystemService(NotificationManager::class.java)
    val s = read(ctx)
    val since = since(s)
    val acc = acc(s)
    StopwatchService.current?.takeIf { since == null }?.detach()
    if (since == null && acc == 0L) {
      nm.cancel(ID)
      return
    }
    if (!canNotify(ctx)) return
    if (since != null) {
      try {
        val i = Intent(ctx, StopwatchService::class.java)
        if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
        return
      } catch (e: Exception) {
        // Android no deja arrancar el servicio desde segundo plano: el reloj chico de Android.
        Log.w("gymtrack", "cronometro sin servicio: ${e.message}")
      }
    }
    nm.notify(ID, build(ctx, since, acc, ticking = false))
  }

  /**
   * La notificacion. ticking: el servicio va a cambiar el titulo cada segundo; si no, andando
   * usa el reloj que Android cuenta solo (chico, arriba).
   */
  fun build(ctx: Context, since: Long?, acc: Long, ticking: Boolean): Notification {
    // Importancia normal pero sin sonido ni vibracion: con la baja Android la manda a
    // "Silenciosas", plegada, y no la promueve a "tiempo real".
    if (Build.VERSION.SDK_INT >= 26) {
      ctx.getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(CHANNEL, "Stopwatch", NotificationManager.IMPORTANCE_DEFAULT).apply {
          setSound(null, null)
          enableVibration(false)
          setShowBadge(false)
        },
      )
    }
    val running = since != null
    val now = System.currentTimeMillis()
    val elapsed = acc + (if (since != null) now - since else 0)
    val open = PendingIntent.getActivity(
      ctx, 0,
      Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    @Suppress("DEPRECATION")
    val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, CHANNEL) else Notification.Builder(ctx)
    b.setSmallIcon(R.drawable.ic_stopwatch)
      .setContentIntent(open)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(Notification.CATEGORY_STOPWATCH)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .addExtras(Bundle().apply { putBoolean(Notification.EXTRA_REQUEST_PROMOTED_ONGOING, true) })
      .addAction(action(ctx, TOGGLE, if (running) "Pause" else "Resume"))
      .addAction(action(ctx, RESTART, "Restart"))
      .addAction(action(ctx, CANCEL, "Cancel"))
    if (running && !ticking) {
      b.setContentTitle("Stopwatch")
        .setUsesChronometer(true).setWhen(now - elapsed).setShowWhen(true)
    } else {
      val time = clock(elapsed)
      // Mas grande que un titulo normal, si el sistema respeta el tamaño (algunos lo ignoran).
      val big = SpannableString(time).apply { setSpan(RelativeSizeSpan(1.6f), 0, time.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }
      b.setContentTitle(big).setShowWhen(false)
      if (!running) b.setContentText("Paused")
      // El texto de la pastilla de la barra de estado en "tiempo real" (Android 16+).
      if (Build.VERSION.SDK_INT >= 36) b.setShortCriticalText(time)
    }
    return b.build()
  }

  /** 00:31 o 1:02:05, como el cronometro de Android. */
  private fun clock(ms: Long): String {
    val t = ms / 1000
    return if (t >= 3600) "%d:%02d:%02d".format(t / 3600, t / 60 % 60, t % 60) else "%02d:%02d".format(t / 60, t % 60)
  }

  private fun action(ctx: Context, what: String, label: String): Notification.Action {
    val i = Intent(ctx, StopwatchAction::class.java).setAction(what)
    val pi = PendingIntent.getBroadcast(ctx, what.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    return Notification.Action.Builder(null, label, pi).build()
  }

  /** Lo que hace cada boton de la notificacion, con la misma cuenta que la app. */
  fun act(ctx: Context, what: String) {
    val s = read(ctx)
    val now = System.currentTimeMillis()
    var since = since(s)
    var acc = acc(s)
    when (what) {
      TOGGLE -> if (since != null) {
        acc += now - since
        since = null
      } else since = now
      RESTART -> {
        since = now
        acc = 0
      }
      CANCEL -> {
        since = null
        acc = 0
      }
      else -> return
    }
    write(ctx, since, acc)
    show(ctx)
    val state = read(ctx).toString()
    webView?.get()?.evaluateJavascript("window.__gtStopwatch && window.__gtStopwatch($state)", null)
  }

  /** Para el servicio: el estado actual, para que arme la notificacion. */
  fun current(ctx: Context): Pair<Long?, Long> = read(ctx).let { since(it) to acc(it) }
}

/**
 * Mientras el cronometro anda, cambia el tiempo de la notificacion al pasar cada segundo. Es
 * un servicio en primer plano para que Android no cierre la app; con la pantalla apagada el
 * telefono duerme y no actualiza, y al prenderla sigue con el tiempo correcto.
 */
class StopwatchService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val tick = Runnable { update() }
  private var started = false

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    current = this
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val (since, acc) = Stopwatch.current(this)
    val n = Stopwatch.build(this, since, acc, ticking = since != null)
    if (Build.VERSION.SDK_INT >= 34) startForeground(Stopwatch.ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    else startForeground(Stopwatch.ID, n)
    started = true
    if (since == null) detach() else schedule(acc + System.currentTimeMillis() - since)
    return START_NOT_STICKY
  }

  private fun update() {
    val (since, acc) = Stopwatch.current(this)
    if (since == null) return detach()
    getSystemService(NotificationManager::class.java).notify(Stopwatch.ID, Stopwatch.build(this, since, acc, ticking = true))
    schedule(acc + System.currentTimeMillis() - since)
  }

  /** El proximo cambio, justo al pasar el segundo. */
  private fun schedule(elapsed: Long) {
    handler.removeCallbacks(tick)
    handler.postDelayed(tick, 1000 - elapsed % 1000 + 5)
  }

  /** En pausa o cancelado: se va el servicio y la notificacion queda (o la saca Stopwatch). */
  fun detach() {
    // Todavia no arranco: onStartCommand vera la pausa y lo hara entonces.
    if (!started) return
    handler.removeCallbacks(tick)
    if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_DETACH)
    else @Suppress("DEPRECATION") stopForeground(false)
    stopSelf()
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    if (current === this) current = null
    super.onDestroy()
  }

  companion object {
    var current: StopwatchService? = null
  }
}

/** window.GymTrackStopwatch en el WebView (src/lib/native.ts). */
internal class StopwatchBridge(private val activity: MainActivity, webView: WebView) {
  init {
    Stopwatch.webView = WeakReference(webView)
  }

  /** El estado guardado aca, como JSON, o "" si la app nunca lo mando. */
  @JavascriptInterface
  fun state(): String = Stopwatch.read(activity)?.toString() ?: ""

  /** La app cambio el cronometro: se guarda y se actualiza la notificacion. */
  @JavascriptInterface
  fun sync(json: String) {
    val s = JSONObject(json)
    val since = if (s.isNull("since")) null else s.getLong("since")
    val acc = s.optLong("acc", 0)
    Stopwatch.write(activity, since, acc)
    activity.runOnUiThread {
      if (since != null && !Stopwatch.canNotify(activity)) activity.askNotifications()
      else Stopwatch.show(activity)
    }
  }
}

/** Los botones de la notificacion; anda tambien con la app cerrada. */
class StopwatchAction : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    Stopwatch.act(context, intent.action ?: return)
  }
}
