import ExpoModulesCore
import MusicKit

// Apple Music through MusicKit and the phone's own Music app player. Needs MusicKit switched on for the App ID, so the
// app keeps it behind FEATURES.appleMusicKit.
public class AppleMusicModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FourCoreAppleMusic")

    Function("access") { () -> String in
      Self.name(MusicAuthorization.currentStatus)
    }

    AsyncFunction("requestAccess") { () async -> String in
      Self.name(await MusicAuthorization.request())
    }

    AsyncFunction("nowPlaying") { () async -> [String: Any]? in
      let player = SystemMusicPlayer.shared
      guard let entry = player.queue.currentEntry else { return nil }
      var out: [String: Any] = ["title": entry.title, "artist": entry.subtitle ?? "", "isPlaying": player.state.playbackStatus == .playing]
      if let url = entry.artwork?.url(width: 300, height: 300), url.scheme == "https" {
        out["artworkUrl"] = url.absoluteString
      }
      return out
    }

    AsyncFunction("play") { () async throws in
      try await SystemMusicPlayer.shared.play()
    }

    AsyncFunction("pause") { () async in
      SystemMusicPlayer.shared.pause()
    }

    AsyncFunction("next") { () async throws in
      try await SystemMusicPlayer.shared.skipToNextEntry()
    }

    AsyncFunction("previous") { () async throws in
      try await SystemMusicPlayer.shared.skipToPreviousEntry()
    }

    AsyncFunction("playPlaylist") { (id: String) async throws in
      let request = MusicCatalogResourceRequest<Playlist>(matching: \.id, equalTo: MusicItemID(id))
      guard let playlist = try await request.response().items.first else {
        throw PlaylistNotFound()
      }
      let player = SystemMusicPlayer.shared
      player.queue = [playlist]
      try await player.play()
    }
  }

  private static func name(_ status: MusicAuthorization.Status) -> String {
    switch status {
    case .authorized: return "authorized"
    case .denied: return "denied"
    case .restricted: return "restricted"
    default: return "undetermined"
    }
  }
}

internal final class PlaylistNotFound: Exception, @unchecked Sendable {
  override var reason: String { "This playlist is not on Apple Music" }
}
