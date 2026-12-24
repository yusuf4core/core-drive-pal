package com.fourcorenutrition.sessionnotification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Pause on the run notification, done in place. The module sends it here only on the location service's notification
 * (which Android removes with the app) and while the app listens for it; otherwise Pause opens the run screen. The
 * recorder pauses exactly as the run screen's Pause does (src/lib/gps-recorder.ts), and posts the notification again
 * with Resume and Finish. Resume and Finish open the run screen (runActions in core). Not exported: only 4Core's own
 * notification can send it.
 */
class RunActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == ACTION_PAUSE) SessionNotificationModule.runAction("pause")
  }

  companion object {
    const val ACTION_PAUSE = "com.fourcorenutrition.sessionnotification.RUN_PAUSE"
  }
}
