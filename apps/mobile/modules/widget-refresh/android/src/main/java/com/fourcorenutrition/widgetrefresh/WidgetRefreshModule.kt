package com.fourcorenutrition.widgetrefresh

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.res.Configuration
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * The app's side of WidgetRefresh: sets the midnight redraw whenever the app gives the widgets new figures
 * (src/lib/home-widget.ts), and, while 4Core is running (in front or not), redraws them when the phone switches between
 * light and dark. That broadcast reaches only a running app, so it is listened for here, not in the manifest.
 */
class WidgetRefreshModule : Module() {
  private var receiver: BroadcastReceiver? = null
  private var night: Int? = null

  override fun definition() = ModuleDefinition {
    Name("FourCoreWidgetRefresh")

    OnCreate { listen() }
    OnDestroy { stopListening() }

    Function("armMidnight") {
      appContext.reactContext?.let { WidgetRefresh.armMidnight(it) }
      Unit
    }
  }

  private fun listen() {
    val context = appContext.reactContext?.applicationContext ?: return
    night = nightOf(context)
    val r = object : BroadcastReceiver() {
      override fun onReceive(c: Context, intent: Intent) {
        val now = nightOf(c)
        if (now == night) return
        night = now
        runCatching { WidgetRefresh.refreshAll(c) }
      }
    }
    runCatching {
      ContextCompat.registerReceiver(context, r, IntentFilter(Intent.ACTION_CONFIGURATION_CHANGED), ContextCompat.RECEIVER_NOT_EXPORTED)
      receiver = r
    }
  }

  private fun stopListening() {
    val context = appContext.reactContext?.applicationContext ?: return
    receiver?.let { runCatching { context.unregisterReceiver(it) } }
    receiver = null
  }

  private fun nightOf(context: Context) = context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
}
