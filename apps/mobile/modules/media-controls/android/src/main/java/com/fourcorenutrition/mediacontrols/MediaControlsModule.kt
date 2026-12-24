package com.fourcorenutrition.mediacontrols

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream

// Play, pause and skip in any audio app on Android, through its media session (src/lib/music/media-session.ts).
// Needs the member's notification access (MediaListenerService). Reads only the session of the app the member chose:
// title, artist, artwork and what it can do. Nothing is kept but the current artwork, in the app's own cache.

private class NoAccess : CodedException("NO_ACCESS", "Notification access is off", null)

class MediaControlsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  private var artKey: String? = null
  private var artFile: File? = null

  override fun definition() = ModuleDefinition {
    Name("FourCoreMediaControls")

    // Artwork from before the app last stopped is not needed: the card asks again.
    OnCreate { clearArtwork() }

    Function("clearArtwork") { clearArtwork() }

    Function("hasAccess") { hasAccess() }

    Function("openAccessSettings") {
      val component = ComponentName(context, MediaListenerService::class.java)
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
          .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, component.flattenToString())
      } else {
        Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
        true
      } catch (e: Exception) {
        // Some phones have no detail screen: the list has 4Core in it.
        try {
          context.startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
          true
        } catch (e: Exception) {
          false
        }
      }
    }

    AsyncFunction("nowPlaying") { packages: List<String> ->
      val controller = controllerFor(packages) ?: return@AsyncFunction null
      describe(controller)
    }

    AsyncFunction("command") { packages: List<String>, what: String ->
      val controls = controllerFor(packages)?.transportControls ?: return@AsyncFunction false
      when (what) {
        "play" -> controls.play()
        "pause" -> controls.pause()
        "next" -> controls.skipToNext()
        "previous" -> controls.skipToPrevious()
        else -> return@AsyncFunction false
      }
      true
    }
  }

  private fun hasAccess(): Boolean = NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)

  private fun controllerFor(packages: List<String>): MediaController? {
    if (!hasAccess()) throw NoAccess()
    val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
    val sessions = try {
      manager.getActiveSessions(ComponentName(context, MediaListenerService::class.java))
    } catch (e: SecurityException) {
      throw NoAccess()
    }
    return packages.firstNotNullOfOrNull { p -> sessions.firstOrNull { it.packageName == p } }
  }

  private fun describe(controller: MediaController): Map<String, Any?>? {
    val meta = controller.metadata ?: return null
    val state = controller.playbackState
    val actions = state?.actions ?: 0L
    val playing = state?.state == PlaybackState.STATE_PLAYING || state?.state == PlaybackState.STATE_BUFFERING
    val title = meta.getString(MediaMetadata.METADATA_KEY_TITLE) ?: meta.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
    val artist = meta.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: meta.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST) ?: meta.getString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE)
    val album = meta.getString(MediaMetadata.METADATA_KEY_ALBUM)
    fun can(flag: Long) = actions and flag != 0L
    return mapOf(
      "title" to title,
      "artist" to artist,
      "album" to album,
      "artworkUrl" to artwork(controller.packageName, title, artist, meta),
      "isPlaying" to playing,
      "canPlay" to (can(PlaybackState.ACTION_PLAY) || can(PlaybackState.ACTION_PLAY_PAUSE)),
      "canPause" to (can(PlaybackState.ACTION_PAUSE) || can(PlaybackState.ACTION_PLAY_PAUSE)),
      "canNext" to can(PlaybackState.ACTION_SKIP_TO_NEXT),
      "canPrevious" to can(PlaybackState.ACTION_SKIP_TO_PREVIOUS),
    )
  }

  /** Deletes every artwork file, the current one and any left from before (prefix now-playing-). */
  @Synchronized
  private fun clearArtwork() {
    artKey = null
    artFile = null
    val dir = appContext.reactContext?.cacheDir ?: return
    dir.listFiles { f -> f.name.startsWith("now-playing-") }?.forEach { it.delete() }
  }

  /** The artwork, small, as a file in the app's cache: one at a time, written again only when the track changes.
   * Synchronized: two polls at once would otherwise delete each other's file. */
  @Synchronized
  private fun artwork(pkg: String, title: String?, artist: String?, meta: MediaMetadata): String? {
    val key = "$pkg|$title|$artist"
    if (key == artKey) return artFile?.let { "file://${it.absolutePath}" }
    artFile?.delete()
    artFile = null
    artKey = null
    // Apps often send the title before the picture: the key is kept only once a picture is written, so it is tried
    // again on the next poll.
    val bitmap = meta.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: meta.getBitmap(MediaMetadata.METADATA_KEY_ART) ?: meta.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON) ?: return null
    return try {
      val side = 256
      val scale = side.toFloat() / maxOf(bitmap.width, bitmap.height, 1)
      val small = if (scale < 1f) Bitmap.createScaledBitmap(bitmap, (bitmap.width * scale).toInt().coerceAtLeast(1), (bitmap.height * scale).toInt().coerceAtLeast(1), true) else bitmap
      val file = File(context.cacheDir, "now-playing-${key.hashCode().toUInt()}.jpg")
      FileOutputStream(file).use { small.compress(Bitmap.CompressFormat.JPEG, 85, it) }
      artFile = file
      artKey = key
      "file://${file.absolutePath}"
    } catch (e: Exception) {
      null
    }
  }
}
