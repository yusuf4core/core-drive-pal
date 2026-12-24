package com.fourcorenutrition.sessionnotification

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.lang.ref.WeakReference

// The rest timer and a GPS session in the notification shade and on the lock screen. The clock is the notification's
// own chronometer, so it counts with the app asleep: the app posts only when the words change. Words come from
// packages/core/src/outside-app.ts. Never weights, food or anything about anyone else.

class RestInfo : Record {
  @Field var title: String = ""
  @Field var label: String = ""
  @Field var next: String? = null
  @Field var endsAt: Double = 0.0
  @Field var url: String = ""
  @Field var channelName: String = ""
  @Field var channelDescription: String = ""
  @Field var colour: String = ""
  /** Rest over from the service at zero (restOverDelivery in core). False: the countdown alone, as before. */
  @Field var service: Boolean = false
  @Field var overTitle: String = ""
  @Field var overBody: String = ""
  @Field var overId: String = ""
  @Field var overChannelId: String = ""
  @Field var overChannelName: String = ""
  @Field var overChannelDescription: String = ""

  fun spec() = RestSpec(
    title = title,
    label = label,
    next = next,
    endsAt = endsAt.toLong(),
    url = url,
    channelName = channelName,
    channelDescription = channelDescription,
    colour = colour,
    overTitle = overTitle,
    overBody = overBody,
    overId = overId,
    overChannelId = overChannelId,
    overChannelName = overChannelName,
    overChannelDescription = overChannelDescription
  )
}

class RunActionInfo : Record {
  /** “pause”, “resume” or “finish” (runActions in core). */
  @Field var id: String = ""
  @Field var label: String = ""
  /** Done in place by a broadcast (Pause), when the app's recorder is there to do it. Otherwise the link is opened. */
  @Field var inPlace: Boolean = false
  /** The run screen's link, with this launch's token (runLinkAction in core). */
  @Field var url: String = ""
}

class RunInfo : Record {
  @Field var title: String = ""
  @Field var running: Boolean = false
  /** Paused by the member: location is off, so the location service's notification is not taken over. */
  @Field var paused: Boolean = false
  @Field var movingMs: Double = 0.0
  @Field var time: String = ""
  @Field var line: String = ""
  @Field var status: String? = null
  @Field var url: String = ""
  @Field var channelName: String = ""
  @Field var channelDescription: String = ""
  @Field var colour: String = ""
  @Field var actions: List<RunActionInfo> = emptyList()
  /** The location task, whose foreground service notification this one takes over while recording. */
  @Field var taskName: String = ""
}

class SessionNotificationModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  override fun definition() = ModuleDefinition {
    Name("FourCoreSessionNotification")

    // Pause from the run notification, done by the app's recorder (src/lib/gps-recorder.ts) while it runs.
    Events(RUN_ACTION_EVENT)

    OnCreate { current = WeakReference(this@SessionNotificationModule) }
    OnDestroy {
      observing = false
      if (current?.get() === this@SessionNotificationModule) current = null
    }
    // Pause is offered in place only while the app listens for it (components/GpsSessionSync.tsx).
    OnStartObserving(RUN_ACTION_EVENT) { observing = true }
    OnStopObserving(RUN_ACTION_EVENT) { observing = false }

    Function("showRest") { info: RestInfo -> showRest(info) }
    Function("clearRest") { clearRest() }
    Function("showRun") { info: RunInfo -> showRun(info) }
    Function("clearRun") { SessionNotifications.cancel(context, RUN_ID) }
  }

  private fun showRest(info: RestInfo): Boolean {
    if (!SessionNotifications.enabled(context)) return false
    val spec = info.spec()
    val left = spec.endsAt - System.currentTimeMillis()
    if (left <= 0) {
      clearRest()
      return false
    }
    // Rest over on time: the short foreground service shows the countdown and posts Rest over at zero, a fresh service
    // for a rest that would not fit the running one's window (restServiceStep in core).
    if (info.service && RestTimerService.show(context, spec)) return true
    // Otherwise the countdown alone, which goes by itself at zero; the scheduled alert brings Rest over. A service
    // already running hands its notification over to this one and stops.
    val posted = SessionNotifications.post(context, null, REST_ID, SessionNotifications.restCountdown(context, spec, left))
    RestTimerService.stop(context, keepNotification = true)
    return posted
  }

  private fun clearRest() {
    RestTimerService.stop(context)
    SessionNotifications.cancel(context, REST_ID)
  }

  private fun showRun(info: RunInfo): Boolean {
    if (!SessionNotifications.enabled(context)) return false
    SessionNotifications.sessionChannel(context, info.channelName, info.channelDescription)
    val text = listOfNotNull(info.status, info.line).joinToString(" · ")
    // While location is on (recording or auto-paused), take over the location service's notification, so the shade
    // shows one for the session. It goes when the service stops. Paused, location is off and the service is stopping,
    // so ours stands alone until the session goes on or ends.
    val service = if (info.paused) null else serviceNotification(info.taskName)
    val channelId = service?.second ?: SESSION_CHANNEL_ID
    val builder = SessionNotifications.base(context, channelId, info.title, info.url, RUN_ID, info.colour).setContentText(text)
    if (info.running) {
      builder.setWhen(System.currentTimeMillis() - info.movingMs.toLong()).setUsesChronometer(true)
    } else {
      builder.setShowWhen(false).setSubText(info.time)
    }
    // Pause or Resume, then Finish: the run screen's own buttons (runActions in core). Pause is done in place only on
    // the location service's notification, which goes with the app, and while the app listens; otherwise it opens the
    // run screen, so it is never a button that does nothing.
    val inPlace = service != null && observing
    info.actions.forEachIndexed { i, action -> actionIntent(action, i, inPlace)?.let { builder.addAction(0, action.label, it) } }
    if (service != null) {
      SessionNotifications.cancel(context, RUN_ID)
      return SessionNotifications.post(context, null, service.first, builder.build())
    }
    return SessionNotifications.post(context, null, RUN_ID, builder.build())
  }

  private fun actionIntent(action: RunActionInfo, index: Int, inPlace: Boolean): PendingIntent? {
    val code = RUN_ID * 10 + index
    if (action.inPlace && inPlace && action.id == "pause") {
      // Explicit, to our own receiver, which is not exported: nothing else can send it.
      val intent = Intent(context, RunActionReceiver::class.java).setAction(RunActionReceiver.ACTION_PAUSE)
      return PendingIntent.getBroadcast(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }
    return if (action.url.isEmpty()) null else SessionNotifications.open(context, action.url, code)
  }

  /** The id and channel of the location task's foreground notification, when it is showing. */
  private fun serviceNotification(taskName: String): Pair<Int, String>? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || taskName.isEmpty()) return null
    val system = context.getSystemService(NotificationManager::class.java)
    val suffix = ":$taskName"
    return system.activeNotifications
      .firstOrNull { it.notification.channelId?.endsWith(suffix) == true }
      ?.let { it.id to it.notification.channelId }
  }

  internal fun emitRunAction(action: String) {
    sendEvent(RUN_ACTION_EVENT, mapOf("action" to action))
  }

  companion object {
    const val RUN_ACTION_EVENT = "onRunAction"

    @Volatile
    private var current: WeakReference<SessionNotificationModule>? = null

    /** The app listens for run actions (GpsSessionSync is mounted). */
    @Volatile
    private var observing = false

    /** Hands an action from the notification to the app's recorder. False when the app's JavaScript is not running. */
    internal fun runAction(action: String): Boolean {
      if (!observing) return false
      val module = current?.get() ?: return false
      return runCatching { module.emitRunAction(action) }.isSuccess
    }
  }
}
