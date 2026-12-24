package com.fourcorenutrition.sessionnotification

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Pause on the run notification. It is only there while location is on, and so while the app's recorder runs: the
 * recorder pauses exactly as the run screen's Pause does (src/lib/gps-recorder.ts), and posts the notification again
 * with Resume and Finish. Resume and Finish open the run screen instead (runActions in core).
 */
class RunActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == ACTION_PAUSE) SessionNotificationModule.runAction("pause")
  }

  companion object {
    const val ACTION_PAUSE = "com.fourcorenutrition.sessionnotification.RUN_PAUSE"
  }
}
