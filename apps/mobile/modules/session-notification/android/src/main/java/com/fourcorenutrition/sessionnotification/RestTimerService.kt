package com.fourcorenutrition.sessionnotification

import android.app.ActivityManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import expo.modules.notifications.service.NotificationsService

/**
 * Rest over on time on Android. The rest countdown runs as a short foreground service (type shortService: no
 * permission screen and no Play declaration, and Android stops it 3 minutes after it starts). It shows the countdown,
 * and at zero:
 * - takes away the scheduled Rest over (lib/rest-timer.ts), which Android would deliver late as an inexact alarm;
 * - posts Rest over itself if 4Core is not in front (restServicePosts in core). In front, the logger buzzes instead.
 * Then it stops. Started only from the app in front (Android allows nothing else), and only for a rest that ends
 * inside the limit (restOverDelivery in core). If Android stops it early, the scheduled alert is still there as the
 * backup. Skip rest, a changed rest past the limit, Finish, auto-finish and sign-out stop it, and nothing is left behind.
 */
class RestTimerService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var wakeLock: PowerManager.WakeLock? = null
  private var spec: RestSpec? = null
  private var lastStartId = 0
  private val atZero = Runnable { restOver() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    lastStartId = startId
    // A stop always comes after the start it stops (intents arrive in order), so the service is in the foreground by then.
    if (intent?.action == ACTION_STOP) {
      finish(keepNotification = intent.getBooleanExtra(EXTRA_KEEP, false))
      return START_NOT_STICKY
    }
    val next = RestSpec.from(intent?.extras)
    // startForeground straight away: Android requires it of a service started with startForegroundService.
    if (next == null || !foreground(next)) {
      finish(keepNotification = false)
      return START_NOT_STICKY
    }
    val left = next.endsAt - System.currentTimeMillis()
    if (left <= 0) {
      finish(keepNotification = false)
      return START_NOT_STICKY
    }
    spec = next
    // The phone may sleep in a pocket: keep the processor awake until zero, never past the service's own limit.
    holdAwake(left + WAKE_MARGIN_MS)
    handler.removeCallbacks(atZero)
    handler.postDelayed(atZero, left)
    return START_NOT_STICKY
  }

  private fun foreground(s: RestSpec): Boolean =
    try {
      val notification = SessionNotifications.restCountdown(this, s, null)
      val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE else 0
      ServiceCompat.startForeground(this, REST_ID, notification, type)
      // Counted from the first time only: a later startForeground is not relied on to give it more time.
      if (startedAt == 0L) startedAt = System.currentTimeMillis()
      true
    } catch (e: Exception) {
      false
    }

  private fun restOver() {
    val s = spec ?: return finish(keepNotification = false)
    // Told now, so the scheduled alert would be a second, late Rest over.
    runCatching { NotificationsService.removeScheduledNotification(applicationContext, s.overId) }
    if (!appInFront()) SessionNotifications.postRestOver(applicationContext, s)
    finish(keepNotification = false)
  }

  /** The app's screen is showing (React Native's “active”): the logger buzzes at zero and nothing is posted. */
  private fun appInFront(): Boolean {
    val info = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(info)
    return info.importance <= ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  private fun holdAwake(ms: Long) {
    val power = getSystemService(Context.POWER_SERVICE) as PowerManager
    val lock = wakeLock ?: power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "fourcore:rest").also {
      it.setReferenceCounted(false)
      wakeLock = it
    }
    lock.acquire(ms.coerceAtMost(LIMIT_MS))
  }

  /**
   * Stops. The countdown goes with it, unless the app has just posted it as a plain notification in its place (a rest
   * made longer than the service may carry), which then stays.
   */
  private fun finish(keepNotification: Boolean) {
    handler.removeCallbacks(atZero)
    spec = null
    startedAt = 0L
    running = false
    wakeLock?.let { if (it.isHeld) it.release() }
    ServiceCompat.stopForeground(this, if (keepNotification) ServiceCompat.STOP_FOREGROUND_DETACH else ServiceCompat.STOP_FOREGROUND_REMOVE)
    // Only if no newer start is on its way, which would otherwise find the service gone.
    stopSelf(lastStartId)
  }

  /** Android's 3 minutes are up (it should never come to this): stop, and leave the scheduled alert as the backup. */
  override fun onTimeout(startId: Int) {
    finish(keepNotification = false)
  }

  override fun onTimeout(startId: Int, fgsType: Int) {
    finish(keepNotification = false)
  }

  override fun onDestroy() {
    handler.removeCallbacks(atZero)
    wakeLock?.let { if (it.isHeld) it.release() }
    startedAt = 0L
    running = false
    super.onDestroy()
  }

  companion object {
    /** REST_SERVICE_LIMIT_MS in core: Android stops a short service 3 minutes after startForeground. */
    const val LIMIT_MS = 3 * 60_000L
    /** REST_SERVICE_MAX_MS in core: the longest rest it carries, counted from when it first went to the foreground. */
    const val MAX_MS = LIMIT_MS - 15_000L
    private const val WAKE_MARGIN_MS = 5_000L
    private const val ACTION_STOP = "com.fourcorenutrition.sessionnotification.REST_STOP"
    private const val EXTRA_KEEP = "keep"

    /** When the running service first went to the foreground, or 0 when none is running. */
    @Volatile
    private var startedAt: Long = 0L

    /** Started and not yet stopped, in this process. */
    @Volatile
    private var running = false

    /**
     * Whether the service may carry a rest ending at endsAt: a new service counts from now, the one running from when
     * it started, so +15 s can never take it past Android's limit.
     */
    fun canCarry(endsAt: Long, now: Long = System.currentTimeMillis()): Boolean {
      val since = if (running && startedAt > 0) startedAt else now
      return endsAt - now >= 1_000 && endsAt - since <= MAX_MS
    }

    /** Starts the service for this rest, or hands it the changed rest. From the app in front only. */
    fun start(context: Context, spec: RestSpec): Boolean {
      val intent = Intent(context, RestTimerService::class.java).putExtras(spec.toBundle())
      return try {
        ContextCompat.startForegroundService(context, intent)
        running = true
        true
      } catch (e: Exception) {
        // Not allowed now (the app is not in front): the scheduled alert carries Rest over.
        false
      }
    }

    /** Stops the service if it is running. With keepNotification, the countdown the app has just posted stays. */
    fun stop(context: Context, keepNotification: Boolean = false) {
      if (!running) return
      running = false
      val intent = Intent(context, RestTimerService::class.java).setAction(ACTION_STOP).putExtra(EXTRA_KEEP, keepNotification)
      try {
        // Allowed while the service runs, which keeps the app out of Android's background limits.
        context.startService(intent)
      } catch (e: Exception) {
        context.stopService(Intent(context, RestTimerService::class.java))
      }
    }
  }
}
