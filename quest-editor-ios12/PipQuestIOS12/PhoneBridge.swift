import CoreLocation
import UIKit
import WebKit

// Native side of window.pdApp, the same contract as quest-editor-app (preload.js and main.js):
//   pdApp.request(url, opts) -> Promise<{status, body}>   status 0 = unreachable, body "" then
//   pdApp.saveFile(name, text) -> Promise                 resolves when shared, rejects when cancelled
// The page calls these; the HTTP call runs here (no CORS), so the phone needs no changes.
final class PhoneBridge: NSObject, WKScriptMessageHandler, CLLocationManagerDelegate {
    weak var webView: WKWebView?
    weak var presenter: UIViewController?

    private let session: URLSession
    private let pinnedSession: URLSession   // same, plus the trust rule for the external services in HostTrust.swift
    private let locationManager = CLLocationManager()
    private var locateRequestId: Int?   // the page's pending locate(true) while the permission prompt is up

    override init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 20
        config.timeoutIntervalForResource = 20
        session = URLSession(configuration: config)
        pinnedSession = URLSession(configuration: config, delegate: HostTrustDelegate(), delegateQueue: nil)
        super.init()
        locationManager.delegate = self
        locationManager.desiredAccuracy = kCLLocationAccuracyBest
        locationManager.distanceFilter = 5
    }

    // Runs before the page script, so window.pdApp exists when the page starts.
    func userScript() -> WKUserScript {
        return WKUserScript(source: PhoneBridge.script, injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }

    private static let script = """
    (function () {
      var pending = {}, nextId = 1;
      window.__pdResolve = function (id, result) {
        var resolve = pending[id];
        delete pending[id];
        if (resolve) resolve(result);
      };
      window.pdApp = {
        request: function (url, opts) {
          return new Promise(function (resolve) {
            var id = nextId++;
            pending[id] = resolve;
            window.webkit.messageHandlers.pd.postMessage({ op: "request", id: id, url: url, opts: opts || {} });
          });
        },
        locate: function (on) {
          return new Promise(function (resolve) {
            var id = nextId++;
            pending[id] = resolve;
            window.webkit.messageHandlers.pd.postMessage({ op: "locate", id: id, on: !!on });
          });
        },
        saveFile: function (name, text) {
          return new Promise(function (resolve, reject) {
            var id = nextId++;
            pending[id] = function (r) { if (r && r.ok) resolve(); else reject(new Error("cancelled")); };
            window.webkit.messageHandlers.pd.postMessage({ op: "save", id: id, name: name, text: text });
          });
        }
      };
    })();
    """

    // MARK: WKScriptMessageHandler

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let op = body["op"] as? String,
              let id = body["id"] as? Int else { return }
        switch op {
        case "request": handleRequest(id: id, message: body)
        case "save": handleSave(id: id, message: body)
        case "locate": handleLocate(id: id, on: (body["on"] as? Bool) ?? false)
        default: break
        }
    }

    // MARK: location (the map's live position)

    private func handleLocate(id: Int, on: Bool) {
        DispatchQueue.main.async {
            if !on {
                self.stopLocating()
                self.reply(id, ["ok": true])
                return
            }
            guard CLLocationManager.locationServicesEnabled() else {
                self.reply(id, ["ok": false, "error": "Location Services are off on this iPad."])
                return
            }
            switch CLLocationManager.authorizationStatus() {
            case .notDetermined:
                self.locateRequestId = id
                self.locationManager.requestWhenInUseAuthorization()
            case .denied, .restricted:
                self.reply(id, ["ok": false, "error": "Location is not allowed for PipQuest (Settings > Privacy > Location Services)."])
            default:
                self.startLocating()
                self.reply(id, ["ok": true])
            }
        }
    }

    private func startLocating() {
        locationManager.startUpdatingLocation()
    }

    private func stopLocating() {
        locationManager.stopUpdatingLocation()
    }

    // The permission prompt was answered: finish the page's pending locate(true).
    func locationManager(_ manager: CLLocationManager, didChangeAuthorization status: CLAuthorizationStatus) {
        guard let id = locateRequestId, status != .notDetermined else { return }
        locateRequestId = nil
        if status == .authorizedWhenInUse || status == .authorizedAlways {
            startLocating()
            reply(id, ["ok": true])
        } else {
            reply(id, ["ok": false, "error": "Location is not allowed for PipQuest (Settings > Privacy > Location Services)."])
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let fix = locations.last, fix.horizontalAccuracy >= 0 else { return }
        pushLocation(["lat": fix.coordinate.latitude, "lng": fix.coordinate.longitude, "accuracy": fix.horizontalAccuracy])
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        // Transient: the device has not got a position yet. Keep waiting.
        if let clError = error as? CLError, clError.code == .locationUnknown { return }
        stopLocating()
        pushLocation(["error": "Location is not available right now."])
    }

    private func pushLocation(_ value: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: value, options: []),
              let json = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async {
            self.webView?.evaluateJavaScript("window.__pdLocation && window.__pdLocation(\(json));", completionHandler: nil)
        }
    }

    // MARK: request

    private func handleRequest(id: Int, message: [String: Any]) {
        guard let urlString = message["url"] as? String,
              let url = URL(string: urlString),
              let scheme = url.scheme?.lowercased(),
              scheme == "http" || scheme == "https" else {
            reply(id, ["status": 0, "body": ""])
            return
        }
        let opts = message["opts"] as? [String: Any] ?? [:]
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.httpMethod = (opts["method"] as? String) ?? "GET"
        if let headers = opts["headers"] as? [String: String] {
            for (key, value) in headers { request.setValue(value, forHTTPHeaderField: key) }
        }
        if let text = opts["body"] as? String {
            request.httpBody = text.data(using: .utf8)
        }

        let urlSession = HostTrustDelegate.pinnedRoots[url.host ?? ""] != nil ? pinnedSession : session
        urlSession.dataTask(with: request) { data, response, error in
            if error != nil {
                self.reply(id, ["status": 0, "body": ""])
                return
            }
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            let text = data.flatMap { String(data: $0, encoding: .utf8) } ?? ""
            self.reply(id, ["status": status, "body": text])
        }.resume()
    }

    // MARK: save (Share sheet, "Save to Files" is in it)

    private func handleSave(id: Int, message: [String: Any]) {
        let rawName = (message["name"] as? String) ?? "export.json"
        let name = rawName.components(separatedBy: CharacterSet(charactersIn: "/:\\")).joined(separator: "_")
        let text = (message["text"] as? String) ?? ""
        let fileURL = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do {
            try text.data(using: .utf8)?.write(to: fileURL, options: .atomic)
        } catch {
            reply(id, ["ok": false])
            return
        }

        DispatchQueue.main.async {
            guard let presenter = self.presenter else {
                self.reply(id, ["ok": false])
                return
            }
            let activity = UIActivityViewController(activityItems: [fileURL], applicationActivities: nil)
            activity.completionWithItemsHandler = { _, completed, _, _ in
                self.reply(id, ["ok": completed])
            }
            // iPad: a share sheet is a popover and needs an anchor.
            if let popover = activity.popoverPresentationController {
                popover.sourceView = presenter.view
                popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            presenter.present(activity, animated: true, completion: nil)
        }
    }

    // MARK: reply to the page

    // Resolves the page's Promise. JSON encoding keeps the payload from breaking the script.
    private func reply(_ id: Int, _ result: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: result, options: []),
              let json = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async {
            self.webView?.evaluateJavaScript("window.__pdResolve(\(id), \(json));", completionHandler: nil)
        }
    }
}
