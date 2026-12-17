import UIKit
import WebKit

// The editor page in a WKWebView, with the phone bridge and the www/ scheme handler attached.
final class ViewController: UIViewController {
    private let bridge = PhoneBridge()
    private let schemeHandler = WWWSchemeHandler()
    private var webView: WKWebView!

    override func loadView() {
        let controller = WKUserContentController()
        controller.addUserScript(bridge.userScript())
        controller.add(bridge, name: "pd")

        let config = WKWebViewConfiguration()
        config.userContentController = controller
        config.setURLSchemeHandler(schemeHandler, forURLScheme: "pdapp")

        webView = WKWebView(frame: .zero, configuration: config)
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        bridge.webView = webView
        bridge.presenter = self
        webView.load(URLRequest(url: URL(string: "pdapp://editor/")!))
    }
}
