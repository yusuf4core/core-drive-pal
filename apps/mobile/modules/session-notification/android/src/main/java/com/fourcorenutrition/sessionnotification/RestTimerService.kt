package com.fourcorenutrition.sessionnotification

import android.app.ActivityManager
import android.app.ForegroundServiceStartNotAllowedException
import android.app.Notification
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
 * - takes away the scheduled Rest over of this rest only (its own identifier, restAlertId in core), which Android
 *   would deliver late as an inexact alarm. The next rest's alert has another identifier, so it is never touched;
 * - posts Rest over itself if 4Core is not in front and that alert is not already showing (restServicePosts in core).
 *   In front, the logger buzzes instead.
 * Then it stops. Started only from the app in front (Android allows nothing else), and only for a rest that fits in
 * its window (restServiceStep in core): each new rest that would not fit in the running service's window gets a fresh
 * service. If Android stops it early, the scheduled alert is still there as the backup. Skip rest, a changed rest past
 * the limit, Finish, auto-finish and sign-out stop it, and nothing is left behind.
 */
class RestTimerService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var wakeLock: PowerManager.WakeLock? = null
  private var spec: RestSpec? = null
  private var generation = 0L
  private var lastStartId = 0
  private val atZero = Runnable { restOver() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    lastStartId = startId
    // A stop always comes after the start it stops (intents arrive in order), so the service is in the foreground by then.
    if (intent != null && intent.action == ACTION_STOP) {
      finish(keepNotification = intent.getBooleanExtra(EXTRA_KEEP, false))
      return START_NOT_STICKY
    }
    val next = RestSpec.from(intent?.extras)
    // Android's rule for a service started with startForegroundService: startForeground first, before anything that
    // can fail, and never stopSelf before it. A failure then falls back to the scheduled alert.
    if (!foreground(next)) return START_NOT_STICKY
    if (next == null) {
      finish(keepNotification = false)
      return START_NOT_STICKY
    }
    generation = intent?.getLongExtra(EXTRA_GENERATION, 0L) ?: 0L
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

  /**
   * Goes to the foreground with the countdown, or with a plain notification if that cannot be built. True when it did.
   * If Android refuses (ForegroundServiceStartNotAllowedException, from Android 12), it has already cleared the
   * requirement, so stopping is safe. Any other failure is tried once more without a type (the manifest's applies).
   */
  private fun foreground(s: RestSpec?): Boolean {
    val notification = runCatching { s?.let { SessionNotifications.restCountdown(this, it, null) } }.getOrNull()
      ?: SessionNotifications.plain(this, s)
    val type = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE else 0
    return try {
      ServiceCompat.startForeground(this, REST_ID, notification, type)
      true
    } catch (e: Exception) {
      if (Build.VERSION.SDK_INT >= 31 && e is ForegroundServiceStartNotAllowedException) {
        stopUnstarted()
        false
      } else {
        retryForeground(notification)
      }
    }
  }

  private fun retryForeground(notification: Notification): Boolean =
    try {
      startForeground(REST_ID, notification)
      true
    } catch (e: Exception) {
      // Nothing more can be done here: Android ends the service. The scheduled alert still brings Rest over.
      stopUnstarted()
      false
    }

  private fun restOver() {
    val s = spec ?: return finish(keepNotification = false)
    // Told now, so the scheduled alert of this rest would be a second, late Rest over. Only this rest's identifier.
    runCatching { NotificationsService.removeScheduledNotification(applicationContext, s.overId) }
    val showing = SessionNotifications.isShowing(applicationContext, s.overId)
    if (!appInFront() && !showing) SessionNotifications.postRestOver(applicationContext, s)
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

  private fun release() {
    handler.removeCallbacks(atZero)
    spec = null
    wakeLock?.let { if (it.isHeld) it.release() }
  }

  /**
   * Stops. The countdown goes with it, unless the app has just posted it as a plain notification in its place (a rest
   * made longer than the service may carry), which then stays.
   */
  private fun finish(keepNotification: Boolean) {
    release()
    forget(generation)
    ServiceCompat.stopForeground(this, if (keepNotification) ServiceCompat.STOP_FOREGROUND_DETACH else ServiceCompat.STOP_FOREGROUND_REMOVE)
    // Only if no newer start is on its way, which would otherwise find the service gone.
    stopSelf(lastStartId)
  }

  /** Never reached the foreground (Android refused): stop without stopForeground. */
  private fun stopUnstarted() {
    release()
    forget(generation)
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
    release()
    forget(generation)
    super.onDestroy()
  }

  companion object {
    /** REST_SERVICE_LIMIT_MS in core: Android stops a short service 3 minutes after startForeground. */
    const val LIMIT_MS = 3 * 60_000L
    /** REST_SERVICE_MAX_MS in core: the longest rest one service carries, counted from when it started. */
    const val MAX_MS = LIMIT_MS - 15_000L
    private const val WAKE_MARGIN_MS = 5_000L
    private const val ACTION_STOP = "com.fourcorenutrition.sessionnotification.REST_STOP"
    private const val EXTRA_KEEP = "keep"
    private const val EXTRA_GENERATION = "generation"
    /**
     * REST_SERVICE_RESTART_AFTER_MS in core: a service is stopped for a fresh one only once it has surely reached the
     * foreground (Android allows 10 seconds), since stopping one before that ends the app.
     */
    const val RESTART_AFTER_MS = 10_000L

    /** When the current service was started, or 0 when none runs. Set by start, so it counts from the request. */
    @Volatile
    private var startedAt: Long = 0L

    /** Which start the current service is: an old service stopping late never clears a newer one's state. */
    @Volatile
    private var current: Long = 0L

    private fun forget(generation: Long) {
      if (generation != 0L && generation == current) {
        current = 0L
        startedAt = 0L
      }
    }

    /**
     * restServiceStep in core: “none”, “start”, “keep” or “restart” for a rest ending at endsAt, with the running
     * service's window counted from when it started.
     */
    internal fun step(endsAt: Long, now: Long = System.currentTimeMillis()): String {
      val left = endsAt - now
      if (left < 1_000 || left > MAX_MS) return "none"
      if (current == 0L || startedAt == 0L) return "start"
      if (endsAt - startedAt <= MAX_MS) return "keep"
      return if (now - startedAt >= RESTART_AFTER_MS) "restart" else "none"
    }

    /**
     * Shows this rest from the service: hands it to the running one when it fits that window, else starts a fresh one
     * (stopping the old first). False when the rest does not fit, or Android would not start it: the caller then
     * posts the plain countdown and the scheduled alert brings Rest over. From the app in front only.
     */
    internal fun show(context: Context, spec: RestSpec): Boolean {
      val now = System.currentTimeMillis()
      return when (step(spec.endsAt, now)) {
        // Already in the foreground: a plain start hands it the changed rest.
        "keep" -> send(context, spec, current, foreground = false)
        "restart" -> {
          // A fresh window: Android counts 3 minutes from each start, and a new startForeground does not extend it.
          context.stopService(Intent(context, RestTimerService::class.java))
          begin(context, spec, now)
        }
        "start" -> begin(context, spec, now)
        else -> false
      }
    }

    private fun begin(context: Context, spec: RestSpec, now: Long): Boolean {
      val generation = now.coerceAtLeast(current + 1)
      current = generation
      startedAt = now
      val ok = send(context, spec, generation, foreground = true)
      if (!ok) forget(generation)
      return ok
    }

    private fun send(context: Context, spec: RestSpec, generation: Long, foreground: Boolean): Boolean {
      val intent = Intent(context, RestTimerService::class.java).putExtras(spec.toBundle()).putExtra(EXTRA_GENERATION, generation)
      return try {
        if (foreground) ContextCompat.startForegroundService(context, intent) else context.startService(intent)
        true
      } catch (e: Exception) {
        // Not allowed now (the app is not in front): the scheduled alert carries Rest over.
        false
      }
    }

    /** Stops the service if it is running. With keepNotification, the countdown the app has just posted stays. */
    internal fun stop(context: Context, keepNotification: Boolean = false) {
      if (current == 0L) return
      forget(current)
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
