package com.fourcorenutrition.mediacontrols

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/**
 * Android lets an app see other apps' media sessions only while it has a notification listener the member has allowed.
 * This one is only that key: it never reads, keeps or sends a notification.
 */
class MediaListenerService : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification?) = Unit
  override fun onNotificationRemoved(sbn: StatusBarNotification?) = Unit
}
