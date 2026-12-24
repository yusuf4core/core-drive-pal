package com.fourcorenutrition.sessionnotification

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

// What the rest timer and a GPS session post: shared by the module (posted straight away) and RestTimerService (the
// rest countdown as a short foreground service, which posts Rest over itself at zero). Words come from
// packages/core/src/outside-app.ts. Never weights, food or anything about anyone else.

internal const val SESSION_CHANNEL_ID = "fourcore-session"
internal const val REST_ID = 4101
internal const val RUN_ID = 4102
/** expo-notifications posts with the request's identifier as the tag and 0 as the id: Rest over uses the same pair. */
internal const val REST_OVER_NOTIFY_ID = 0

/**
 * The rest countdown and its Rest over, as plain values that travel in an Intent to the service. Public: RestInfo (a
 * public Expo record) returns it, and Kotlin refuses a public function that exposes an internal type.
 */
data class RestSpec(
  val title: String,
  val label: String,
  val next: String?,
  val endsAt: Long,
  val url: String,
  val channelName: String,
  val channelDescription: String,
  val colour: String,
  val overTitle: String,
  val overBody: String,
  /** restAlertId in core (“rest-end-<endsAt>”): this rest's scheduled alert, and the tag Rest over is posted with. */
  val overId: String,
  /** REST_ALERT_CHANNEL in core (“rest-over”). */
  val overChannelId: String,
  val overChannelName: String,
  val overChannelDescription: String
) {
  fun toBundle(): Bundle = Bundle().apply {
    putString("title", title)
    putString("label", label)
    putString("next", next)
    putLong("endsAt", endsAt)
    putString("url", url)
    putString("channelName", channelName)
    putString("channelDescription", channelDescription)
    putString("colour", colour)
    putString("overTitle", overTitle)
    putString("overBody", overBody)
    putString("overId", overId)
    putString("overChannelId", overChannelId)
    putString("overChannelName", overChannelName)
    putString("overChannelDescription", overChannelDescription)
  }

  companion object {
    fun from(b: Bundle?): RestSpec? {
      if (b == null || !b.containsKey("endsAt")) return null
      return RestSpec(
        title = b.getString("title") ?: "",
        label = b.getString("label") ?: "",
        next = b.getString("next"),
        endsAt = b.getLong("endsAt"),
        url = b.getString("url") ?: "",
        channelName = b.getString("channelName") ?: "",
        channelDescription = b.getString("channelDescription") ?: "",
        colour = b.getString("colour") ?: "",
        overTitle = b.getString("overTitle") ?: "",
        overBody = b.getString("overBody") ?: "",
        overId = b.getString("overId") ?: "",
        overChannelId = b.getString("overChannelId") ?: "",
        overChannelName = b.getString("overChannelName") ?: "",
        overChannelDescription = b.getString("overChannelDescription") ?: ""
      )
    }
  }
}

internal object SessionNotifications {
  fun manager(context: Context) = NotificationManagerCompat.from(context)

  fun enabled(context: Context) = manager(context).areNotificationsEnabled()

  /** The ongoing channel. Low: no sound and no heads-up. Rest over has its own channel. */
  fun sessionChannel(context: Context, name: String, description: String) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val system = context.getSystemService(NotificationManager::class.java)
    val channel = NotificationChannel(SESSION_CHANNEL_ID, name, NotificationManager.IMPORTANCE_LOW).apply {
      this.description = description
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    system.createNotificationChannel(channel)
  }

  /**
   * The Rest over channel, high importance, as lib/rest-timer.ts makes it through expo-notifications (the same id, so
   * there is one channel). Made here only if the app has not made it yet. No sound option: the phone's default.
   */
  private fun restOverChannel(context: Context, spec: RestSpec) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || spec.overChannelId.isEmpty()) return
    val system = context.getSystemService(NotificationManager::class.java)
    if (system.getNotificationChannel(spec.overChannelId) != null) return
    val channel = NotificationChannel(spec.overChannelId, spec.overChannelName, NotificationManager.IMPORTANCE_HIGH).apply {
      description = spec.overChannelDescription
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    system.createNotificationChannel(channel)
  }

  fun open(context: Context, url: String, requestCode: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    return PendingIntent.getActivity(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun colourOf(hex: String): Int? = runCatching { Color.parseColor(hex) }.getOrNull()

  /**
   * The rest service's notification when the countdown cannot be built: the 4Core mark and the app's name, on the
   * session channel. Built from nothing that can fail, so the service always reaches the foreground (Android's rule).
   */
  fun plain(context: Context, spec: RestSpec?): Notification {
    val label = context.applicationInfo.loadLabel(context.packageManager).toString()
    sessionChannel(context, spec?.channelName?.takeIf { it.isNotEmpty() } ?: label, spec?.channelDescription ?: "")
    return NotificationCompat.Builder(context, SESSION_CHANNEL_ID)
      .setSmallIcon(R.drawable.fourcore_session_icon)
      .setContentTitle(spec?.title?.takeIf { it.isNotEmpty() } ?: label)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
      .build()
  }

  /** Whether a notification with this tag (a rest's scheduled alert, already delivered) is in the shade. */
  fun isShowing(context: Context, tag: String): Boolean {
    if (tag.isEmpty()) return false
    val system = context.getSystemService(NotificationManager::class.java) ?: return false
    return runCatching { system.activeNotifications.any { it.tag == tag } }.getOrDefault(false)
  }

  /** The 4Core mark (fourcore_session_icon), the app's notification icon: the same for every 4Core notification. */
  fun base(context: Context, channelId: String, title: String, url: String, requestCode: Int, colour: String): NotificationCompat.Builder {
    val builder = NotificationCompat.Builder(context, channelId)
      .setSmallIcon(R.drawable.fourcore_session_icon)
      .setContentTitle(title)
      .setContentIntent(open(context, url, requestCode))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setShowWhen(true)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
    colourOf(colour)?.let { builder.setColor(it) }
    return builder
  }

  /** The rest countdown: the notification's own chronometer counts down to the end of rest, with the app asleep. */
  fun restCountdown(context: Context, spec: RestSpec, timeoutAfter: Long?): Notification {
    sessionChannel(context, spec.channelName, spec.channelDescription)
    val line = spec.next ?: spec.label
    val builder = base(context, SESSION_CHANNEL_ID, spec.title, spec.url, REST_ID, spec.colour)
      // “Rest” is already the header (sub text): the line under the title says what comes next.
      .setContentText(line)
      .setSubText(spec.label)
      .setWhen(spec.endsAt)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setStyle(NotificationCompat.BigTextStyle().bigText(line))
    if (timeoutAfter != null) builder.setTimeoutAfter(timeoutAfter)
    return builder.build()
  }

  /**
   * Rest over, posted by RestTimerService at the end of rest with the app away. The same tag and id as the scheduled
   * alert, so a late one could only ever replace it, and dismissNotificationAsync(“rest-end”) clears it.
   */
  fun postRestOver(context: Context, spec: RestSpec): Boolean {
    if (!enabled(context) || spec.overId.isEmpty()) return false
    restOverChannel(context, spec)
    val builder = NotificationCompat.Builder(context, spec.overChannelId)
      .setSmallIcon(R.drawable.fourcore_session_icon)
      .setContentTitle(spec.overTitle)
      .setContentText(spec.overBody)
      .setStyle(NotificationCompat.BigTextStyle().bigText(spec.overBody))
      .setContentIntent(open(context, spec.url, REST_ID + 1))
      .setAutoCancel(true)
      // If the scheduled alert lands at the same moment (same tag and id), this replaces it without a second sound.
      .setOnlyAlertOnce(true)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setDefaults(NotificationCompat.DEFAULT_ALL)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
    colourOf(spec.colour)?.let { builder.setColor(it) }
    return post(context, spec.overId, REST_OVER_NOTIFY_ID, builder.build())
  }

  fun post(context: Context, tag: String?, id: Int, notification: Notification): Boolean =
    try {
      manager(context).notify(tag, id, notification)
      true
    } catch (e: SecurityException) {
      // No notification permission: the session goes on without it.
      false
    }

  fun cancel(context: Context, id: Int) {
    manager(context).cancel(id)
  }
}
