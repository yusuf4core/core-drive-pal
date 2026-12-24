package com.fourcorenutrition.sessionnotification

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

// The rest timer and a GPS session in the notification shade and on the lock screen. The clock is the notification's
// own chronometer, so it counts with the app asleep: the app posts only when the words change. Words come from
// packages/core/src/outside-app.ts. Never weights, food or anything about anyone else.

private const val CHANNEL_ID = "fourcore-session"
private const val REST_ID = 4101
private const val RUN_ID = 4102

class RestInfo : Record {
  @Field var title: String = ""
  @Field var label: String = ""
  @Field var next: String? = null
  @Field var endsAt: Double = 0.0
  @Field var url: String = ""
  @Field var channelName: String = ""
  @Field var channelDescription: String = ""
}

class RunInfo : Record {
  @Field var title: String = ""
  @Field var running: Boolean = false
  @Field var movingMs: Double = 0.0
  @Field var time: String = ""
  @Field var line: String = ""
  @Field var status: String? = null
  @Field var url: String = ""
  @Field var channelName: String = ""
  @Field var channelDescription: String = ""
  /** The location task, whose foreground service notification this one takes over while recording. */
  @Field var taskName: String = ""
}

class SessionNotificationModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  override fun definition() = ModuleDefinition {
    Name("FourCoreSessionNotification")

    Function("showRest") { info: RestInfo -> showRest(info) }
    Function("clearRest") { cancel(REST_ID) }
    Function("showRun") { info: RunInfo -> showRun(info) }
    Function("clearRun") { cancel(RUN_ID) }
  }

  private fun manager() = NotificationManagerCompat.from(context)

  private fun channel(name: String, description: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val system = context.getSystemService(NotificationManager::class.java)
    // Low: no sound and no heads-up. The end of rest has its own alert (lib/rest-timer.ts).
    val channel = NotificationChannel(CHANNEL_ID, name, NotificationManager.IMPORTANCE_LOW).apply {
      this.description = description
      setShowBadge(false)
      lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
    }
    system.createNotificationChannel(channel)
  }

  private fun tap(url: String, requestCode: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun base(channelId: String, title: String, url: String, requestCode: Int) =
    NotificationCompat.Builder(context, channelId)
      .setSmallIcon(R.drawable.fourcore_session_icon)
      .setContentTitle(title)
      .setContentIntent(tap(url, requestCode))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setShowWhen(true)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)

  private fun showRest(info: RestInfo): Boolean {
    if (!manager().areNotificationsEnabled()) return false
    channel(info.channelName, info.channelDescription)
    val left = info.endsAt.toLong() - System.currentTimeMillis()
    if (left <= 0) {
      cancel(REST_ID)
      return false
    }
    val builder = base(CHANNEL_ID, info.title, info.url, REST_ID)
      // “Rest” is already the header (sub text): the line under the title says what comes next.
      .setContentText(info.next ?: info.label)
      .setSubText(info.label)
      // Counts down to the end of rest by itself, then goes: the end-of-rest alert takes over.
      .setWhen(info.endsAt.toLong())
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setTimeoutAfter(left)
    builder.setStyle(NotificationCompat.BigTextStyle().bigText(info.next ?: info.label))
    return post(REST_ID, builder)
  }

  private fun showRun(info: RunInfo): Boolean {
    if (!manager().areNotificationsEnabled()) return false
    channel(info.channelName, info.channelDescription)
    val text = listOfNotNull(info.status, info.line).joinToString(" · ")
    // While location is on (recording or auto-paused), take over the location service's notification, so the shade
    // shows one for the session. It goes when the service stops. Paused, the service is stopped, so ours stands alone
    // until the session goes on or ends.
    val service = serviceNotification(info.taskName)
    val channelId = service?.second ?: CHANNEL_ID
    val builder = base(channelId, info.title, info.url, RUN_ID).setContentText(text)
    if (info.running) {
      builder.setWhen(System.currentTimeMillis() - info.movingMs.toLong()).setUsesChronometer(true)
    } else {
      builder.setShowWhen(false).setSubText(info.time)
    }
    if (service != null) {
      cancel(RUN_ID)
      return post(service.first, builder)
    }
    return post(RUN_ID, builder)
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

  private fun post(id: Int, builder: NotificationCompat.Builder): Boolean =
    try {
      manager().notify(id, builder.build())
      true
    } catch (e: SecurityException) {
      // No notification permission: the session goes on without it.
      false
    }

  private fun cancel(id: Int) {
    manager().cancel(id)
  }
}
