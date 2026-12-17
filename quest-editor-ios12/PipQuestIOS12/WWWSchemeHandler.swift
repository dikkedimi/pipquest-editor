import Foundation
import WebKit

// Serves the bundled www/ folder at pdapp://editor/, the same address the Electron app uses.
// A custom scheme gives the page a stable origin (localStorage, relative vendor and font paths).
final class WWWSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: String = {
        let url = Bundle.main.url(forResource: "www", withExtension: nil)
        return (url?.standardizedFileURL.path ?? "") + "/"
    }()

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        var relative = url.path.removingPercentEncoding ?? url.path
        if relative.isEmpty || relative == "/" { relative = "/index.html" }

        // Only files inside www/ are served.
        let file = URL(fileURLWithPath: root + relative).standardizedFileURL
        guard file.path.hasPrefix(root), let data = try? Data(contentsOf: file) else {
            respond(urlSchemeTask, url: url, status: 404, mime: "text/plain", data: Data("not found".utf8))
            return
        }
        respond(urlSchemeTask, url: url, status: 200, mime: WWWSchemeHandler.mimeType(file.pathExtension), data: data)
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private func respond(_ task: WKURLSchemeTask, url: URL, status: Int, mime: String, data: Data) {
        let headers = ["Content-Type": mime, "Content-Length": String(data.count)]
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else {
            task.didFailWithError(URLError(.unknown))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    private static func mimeType(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "application/javascript"
        case "css": return "text/css"
        case "json": return "application/json"
        case "png": return "image/png"
        case "svg": return "image/svg+xml"
        case "ttf": return "font/ttf"
        default: return "application/octet-stream"
        }
    }
}
