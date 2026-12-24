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
  /** The start this service marked as in the foreground (inForeground), so onDestroy clears only its own mark. */
  private var foregroundGeneration = 0L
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
    // Set first, so a start that fails below forgets its own state, not an older start's.
    generation = intent?.getLongExtra(EXTRA_GENERATION, 0L) ?: 0L
    // Android's rule for a service started with startForegroundService: startForeground first, before anything that
    // can fail, and never stopSelf before it. A failure then falls back to the scheduled alert.
    if (!foreground(next)) return START_NOT_STICKY
    // In the foreground: from here on it may be stopped. Marked before stopWanted is read (stop does the reverse), so
    // a stop asked for at this moment is never missed by both.
    foregroundGeneration = generation
    inForeground = generation
    val wanted = stopWanted
    if (wanted != null) {
      // A stop asked for while it was on its way to the foreground: done now that startForeground has returned.
      stopWanted = null
      finish(keepNotification = wanted)
      return START_NOT_STICKY
    }
    if (next == null) {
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
    val s = spec
    if (s != null) {
      // Told now, so the scheduled alert of this rest would be a second, late Rest over. Only this rest's identifier.
      runCatching { NotificationsService.removeScheduledNotification(applicationContext, s.overId) }
      try {
        val showing = SessionNotifications.isShowing(applicationContext, s.overId)
        if (!appInFront() && !showing) SessionNotifications.postRestOver(applicationContext, s)
      } catch (e: Exception) {
        // Could not post: the service still stops below.
      }
    }
    // Zero always ends here, whatever happened above.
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
    if (inForeground == foregroundGeneration) inForeground = 0L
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

    /** When the current service was started, or 0 when none runs. Set by start, so it counts from the request. */
    @Volatile
    private var startedAt: Long = 0L

    /** Which start the current service is: an old service stopping late never clears a newer one's state. */
    @Volatile
    private var current: Long = 0L

    /**
     * The start whose service has reached the foreground, or 0: set right after startForeground returns, cleared in
     * onDestroy. Only such a service is ever stopped, since stopping one before its startForeground ends the app.
     */
    @Volatile
    private var inForeground: Long = 0L

    /**
     * A stop asked for before the service reached the foreground (its keepNotification), or null. The service stops as
     * soon as startForeground has returned.
     */
    @Volatile
    private var stopWanted: Boolean? = null

    private fun forget(generation: Long) {
      if (generation != 0L && generation == current) {
        current = 0L
        startedAt = 0L
      }
    }

    /**
     * restServiceStep in core: “none”, “start”, “keep” or “restart” for a rest ending at endsAt, with the running
     * service's window counted from when it started, and a restart only once that service is in the foreground.
     */
    internal fun step(endsAt: Long, now: Long = System.currentTimeMillis()): String {
      val left = endsAt - now
      if (left < 1_000 || left > MAX_MS) return "none"
      if (current == 0L || startedAt == 0L) return "start"
      if (endsAt - startedAt <= MAX_MS) return "keep"
      return if (inForeground == current) "restart" else "none"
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
          // The running service is in the foreground (step), so stopping it here is safe.
          context.stopService(Intent(context, RestTimerService::class.java))
          begin(context, spec, now)
        }
        "start" -> begin(context, spec, now)
        else -> false
      }
    }

    private fun begin(context: Context, spec: RestSpec, now: Long): Boolean {
      // Always newer than any earlier start, so an old service's foreground mark never matches this one.
      val generation = now.coerceAtLeast(maxOf(current, inForeground) + 1)
      current = generation
      startedAt = now
      // This start replaces whatever a stop was waiting for. Cleared before it is sent, so the new service never reads
      // an older stop; put back if it was not sent, so a start still on its way stops as it was asked to.
      val waiting = stopWanted
      stopWanted = null
      val ok = send(context, spec, generation, foreground = true)
      if (!ok) {
        forget(generation)
        stopWanted = waiting
      }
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

    /**
     * Stops whatever runs: a start on its way, or a service in the foreground, also one whose state was cleared at zero
     * just as a changed rest reached it. With keepNotification, the countdown the app has just posted stays.
     */
    internal fun stop(context: Context, keepNotification: Boolean = false) {
      if (current == 0L && inForeground == 0L) return
      current = 0L
      startedAt = 0L
      // Recorded before inForeground is read (the service does the reverse), so one of the two always acts on it.
      stopWanted = keepNotification
      // Not in the foreground yet: the service stops itself as soon as startForeground has returned.
      if (inForeground == 0L) return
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
