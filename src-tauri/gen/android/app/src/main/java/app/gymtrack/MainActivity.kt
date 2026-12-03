package app.gymtrack

import android.Manifest
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts

class MainActivity : TauriActivity() {
  // Permiso de notificaciones (Android 13+), pedido al arrancar el cronometro: si lo da, aparece.
  private val notifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
    Stopwatch.show(this)
  }

  fun askNotifications() {
    if (Build.VERSION.SDK_INT >= 33) notifications.launch(Manifest.permission.POST_NOTIFICATIONS)
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    // La app dibuja debajo de las barras del sistema (los margenes los pone el CSS con
    // env(safe-area-inset-*)). Iconos claros: casi todos los temas son oscuros.
    val bars = SystemBarStyle.dark(Color.TRANSPARENT)
    enableEdgeToEdge(bars, bars)
    super.onCreate(savedInstanceState)
  }

  // Actualizaciones desde GitHub (Updater.kt) y el cronometro en una notificacion
  // (Stopwatch.kt): el WebView los ve como window.GymTrackUpdater y window.GymTrackStopwatch.
  override fun onWebViewCreate(webView: WebView) {
    super.onWebViewCreate(webView)
    webView.addJavascriptInterface(Updater(this, webView), "GymTrackUpdater")
    webView.addJavascriptInterface(StopwatchBridge(this, webView), "GymTrackStopwatch")
  }
}
