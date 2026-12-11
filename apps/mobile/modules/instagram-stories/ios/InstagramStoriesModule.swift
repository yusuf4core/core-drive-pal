import ExpoModulesCore
import UIKit

// Hands a picture to Instagram Stories through the pasteboard, as Instagram's sharing guide asks, then opens it.
public class InstagramStoriesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FourCoreInstagramStories")

    AsyncFunction("share") { (link: URL, file: URL, isSticker: Bool, backgroundTop: String, backgroundBottom: String, promise: Promise) in
      guard let data = try? Data(contentsOf: file) else {
        promise.reject("ERR_IMAGE", "The picture could not be read")
        return
      }
      var item: [String: Any] = [:]
      if isSticker {
        item["com.instagram.sharedSticker.stickerImage"] = data
        item["com.instagram.sharedSticker.backgroundTopColor"] = backgroundTop
        item["com.instagram.sharedSticker.backgroundBottomColor"] = backgroundBottom
      } else {
        item["com.instagram.sharedSticker.backgroundImage"] = data
      }
      // Only Instagram needs it, and only for a moment.
      UIPasteboard.general.setItems([item], options: [.expirationDate: Date().addingTimeInterval(300), .localOnly: true])
      UIApplication.shared.open(link, options: [:]) { opened in
        promise.resolve(opened)
      }
    }.runOnQueue(.main)
  }
}
