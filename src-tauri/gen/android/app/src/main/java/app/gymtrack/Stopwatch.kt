package app.gymtrack

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.time.Duration
import java.time.Instant

/**
 * El cronometro como notificacion, como el reloj de Samsung: en "tiempo real" (Live Update), con
 * el tiempo corriendo (lo cuenta Android, sin que la app este abierta) y botones a la vista para
 * pausar o seguir, volver a cero y seguir contando, o cancelarlo. La notificacion esta mientras
 * el cronometro tenga tiempo (andando o en pausa) y se va al cancelarlo o al hacer Reset.
 *
 * Android solo promueve a "tiempo real" las notificaciones con plantilla estandar (sin vista
 * propia), siempre en curso y con titulo. El tiempo va por segundos: ninguna API publica deja
 * que una app muestre centesimas corriendo en una notificacion.
 *
 * El estado ({since, acc}, igual que src/lib/stopwatch.svelte.ts) se guarda aca, en
 * SharedPreferences, porque los botones de la notificacion lo cambian con la app cerrada. El
 * WebView lo ve como window.GymTrackStopwatch: sync() cada vez que cambia en la app, state() al
 * abrir; si cambia desde la notificacion con la app abierta, avisa por window.__gtStopwatch.
 */
internal object Stopwatch {
  private const val PREFS = "stopwatch"
  private const val CHANNEL = "stopwatch"
  private const val ID = 1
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

  fun canNotify(ctx: Context) =
    Build.VERSION.SDK_INT < 33 || ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

  /** Muestra, actualiza o saca la notificacion segun el estado guardado. */
  fun show(ctx: Context) {
    val nm = ctx.getSystemService(NotificationManager::class.java)
    val s = read(ctx)
    val since = s?.optLong("since", -1)?.takeIf { !s.isNull("since") }
    val acc = s?.optLong("acc", 0) ?: 0
    if (since == null && acc == 0L) {
      nm.cancel(ID)
      return
    }
    if (!canNotify(ctx)) return
    // Importancia normal pero sin sonido ni vibracion: con la baja Android la manda a
    // "Silenciosas", plegada, y los botones no se ven sin desplegarla.
    if (Build.VERSION.SDK_INT >= 26) {
      nm.createNotificationChannel(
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
      .setContentTitle("Stopwatch")
      .setContentIntent(open)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(Notification.CATEGORY_STOPWATCH)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .addExtras(Bundle().apply { putBoolean(Notification.EXTRA_REQUEST_PROMOTED_ONGOING, true) })
      .addAction(action(ctx, TOGGLE, if (running) "Pause" else "Resume"))
      .addAction(action(ctx, RESTART, "Restart"))
      .addAction(action(ctx, CANCEL, "Cancel"))
    if (Build.VERSION.SDK_INT >= 37) {
      // Android 17: el tiempo grande, como metrica (corre sola o queda quieta en pausa).
      val time = if (running) Notification.Metric.TimeDifference.forStopwatch(Instant.ofEpochMilli(now - elapsed), Notification.Metric.TimeDifference.FORMAT_CHRONOMETER)
      else Notification.Metric.TimeDifference.forPausedStopwatch(Duration.ofMillis(elapsed), Notification.Metric.TimeDifference.FORMAT_CHRONOMETER)
      b.setStyle(Notification.MetricStyle().addMetric(Notification.Metric(time, if (running) "Running" else "Paused")))
        .setShowWhen(false)
    } else if (running) {
      // Antes: el cronometro de la notificacion, que cuenta desde "when".
      b.setContentText("Running").setUsesChronometer(true).setWhen(now - elapsed).setShowWhen(true)
    } else {
      b.setContentText("Paused at ${clock(elapsed)}").setShowWhen(false)
    }
    nm.notify(ID, b.build())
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
    var since = s?.takeIf { !it.isNull("since") }?.getLong("since")
    var acc = s?.optLong("acc", 0) ?: 0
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
