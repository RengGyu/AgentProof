import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {

    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene,
              let appDelegate = UIApplication.shared.delegate as? AppDelegate else { return }
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = appDelegate.bridgeViewController
        self.window = window
        window.makeKeyAndVisible()

        // A link that launched the app arrives here only. The plugins are already loaded, and the App plugin
        // keeps the link until the web app listens.
        self.scene(scene, openURLContexts: connectionOptions.urlContexts)
        for activity in connectionOptions.userActivities {
            self.scene(scene, continue: activity)
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        for context in URLContexts {
            var options: [UIApplication.OpenURLOptionsKey: Any] = [.openInPlace: context.options.openInPlace]
            options[.sourceApplication] = context.options.sourceApplication
            options[.annotation] = context.options.annotation
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: context.url, options: options)
        }
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
    }
}

/// Capacitor 7 opens the in-app browser in a new window without a scene, which never appears in a scene-based app.
/// Capacitor 8 presents it from the bridge view controller instead; this does the same. Remove it after upgrading.
extension CapacitorBridge {
    static func presentFromBridgeViewController() {
        guard let original = class_getInstanceMethod(CapacitorBridge.self, #selector(presentVC(_:animated:completion:))),
              let replacement = class_getInstanceMethod(CapacitorBridge.self, #selector(presentInScene(_:animated:completion:))) else { return }
        method_setImplementation(original, method_getImplementation(replacement))
    }

    @objc private func presentInScene(_ viewControllerToPresent: UIViewController, animated flag: Bool, completion: (() -> Void)?) {
        viewController?.present(viewControllerToPresent, animated: flag, completion: completion)
    }
}
