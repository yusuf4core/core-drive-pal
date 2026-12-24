package com.fourcorenutrition.widgetrefresh

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import java.util.Calendar

/**
 * Redraws 4Core's home-screen widgets without the app. The widgets (expo-widgets, src/widgets/TodayCoresAndroid.tsx)
 * are drawn from the figures the app last gave them, with the phone's light or dark and date at the moment of drawing:
 * on a later day than the figures' own, the Cores show at 0. Android draws a widget only when asked, so this asks:
 * - at midnight, from an inexact alarm (setWindow: no exact alarm permission), so “Today” is never yesterday's Cores;
 * - when the time, time zone or language changes, after a restart and after an update (WidgetRefreshReceiver);
 * - when the phone switches between light and dark while 4Core is running, even in the background (the module).
 * With 4Core not running at all, a light or dark switch is put right by the widget's 30-minute update or the next
 * midnight, whichever is first (plugins/with-native-fixes.js sets the update period).
 * It asks with the standard widget update broadcast, sent to each of 4Core's widget providers: nothing else changes.
 */
object WidgetRefresh {
  internal const val ACTION_MIDNIGHT = "com.fourcorenutrition.widgetrefresh.MIDNIGHT"
  /** Android 12 and later give a windowed alarm at least 10 minutes: the redraw comes in the first 10 after midnight. */
  private const val WINDOW_MS = 10 * 60_000L

  /** Draws every placed 4Core widget again, then sets the next midnight. */
  fun refreshAll(context: Context) {
    val app = context.applicationContext
    val manager = AppWidgetManager.getInstance(app)
    var placed = false
    for (provider in manager.getInstalledProvidersForPackage(app.packageName, null)) {
      val ids = manager.getAppWidgetIds(provider.provider)
      if (ids.isEmpty()) continue
      placed = true
      val update = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .setComponent(provider.provider)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
      app.sendBroadcast(update)
    }
    if (placed) armMidnight(app) else cancelMidnight(app)
  }

  /** The redraw at the start of the next day, replacing any set before. Does not wake the phone: it comes when it wakes. */
  fun armMidnight(context: Context) {
    val app = context.applicationContext
    val alarms = app.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val next = Calendar.getInstance().apply {
      add(Calendar.DAY_OF_YEAR, 1)
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 1)
      set(Calendar.MILLISECOND, 0)
    }
    runCatching { alarms.setWindow(AlarmManager.RTC, next.timeInMillis, WINDOW_MS, midnight(app)) }
  }

  private fun cancelMidnight(context: Context) {
    val alarms = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    runCatching { alarms.cancel(midnight(context)) }
  }

  private fun midnight(context: Context): PendingIntent {
    val intent = Intent(context, WidgetRefreshReceiver::class.java).setAction(ACTION_MIDNIGHT)
    return PendingIntent.getBroadcast(context, 4201, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
}

/** Midnight, and the system broadcasts in this module's manifest: each redraws the widgets. */
class WidgetRefreshReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    runCatching { WidgetRefresh.refreshAll(context) }
  }
}
