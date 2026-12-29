import AuthenticationServices
import CryptoKit
import UIKit
import WebKit
import WidgetKit

/// The app itself: the same full-screen 3D page as on Android, and what it can ask the phone to do (native.ts, Bridge.java).
final class Room: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler, UIScrollViewDelegate, ASWebAuthenticationPresentationContextProviding, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    private static let home = URL(string: "\(Files.scheme)://app/index.html")!
    private let store = Store(), files = Files(), album = DispatchQueue(label: "boo.fini.album")
    private lazy var web = makeWeb()
    private var widgets = 0, keyboard: CGFloat = 0, signing: ASWebAuthenticationSession?, redraw: DispatchWorkItem?
    /// Which screen the widget asked for, and where the browser came back to. The page is told once.
    private var openFini = 0, openPanel = "", openTown = "", back = ""

    /// The page's question that Apple's sheet is answering.
    private var asked: NSNumber?
    /// From the App Store, and not a test on TestFlight or a simulator.
    private static let released: Bool = {
        #if DEBUG || targetEnvironment(simulator)
        return false
        #else
        return Bundle.main.appStoreReceiptURL.map { $0.lastPathComponent != "sandboxReceipt" } ?? false
        #endif
    }()

    // ---- the page

    private func makeWeb() -> WKWebView {
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(files, forURLScheme: Files.scheme)
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.add(self, name: "fini")
        c.userContentController.addUserScript(WKUserScript(source: Room.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let w = WKWebView(frame: .zero, configuration: c)
        w.uiDelegate = self
        w.navigationDelegate = self
        w.isOpaque = false
        w.backgroundColor = UIColor(named: "Sky")
        w.allowsLinkPreview = false
        w.scrollView.isScrollEnabled = false
        w.scrollView.bounces = false
        w.scrollView.contentInsetAdjustmentBehavior = .never
        w.scrollView.delegate = self
        #if DEBUG
        if let ms = ProcessInfo.processInfo.environment["FINI_SHIFT"].flatMap(Double.init) {
            c.userContentController.addUserScript(WKUserScript(source: "{ const D = Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + \(ms)); } static now() { return D.now() + \(ms); } }; }", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        w.isInspectable = true
        #endif
        return w
    }

    /// The page expects its answers at once. A prompt is the one thing a page can wait for, and it never reaches the screen.
    private static let bridge = """
    (() => {
      const ask = (what, ...a) => window.prompt("fini:" + what, JSON.stringify(a)) ?? "";
      window.FiniNative = {
        load: () => ask("load") || "{}", save: (j) => void ask("save", j), status: () => ask("status"), done: () => ask("done") || "[]", haptic: (k) => void ask("haptic", k),
        frames: (f, m) => Number(ask("frames", f, m)), pin: () => {}, call: (id, method, json) => window.webkit.messageHandlers.fini.postMessage({ id, method, json }),
      };
      // These two are only for pages from https, and this one comes out of the app.
      if (!crypto.randomUUID) crypto.randomUUID = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
      if (!crypto.subtle) Object.defineProperty(crypto, "subtle", { value: { digest: async (_, d) => Uint8Array.from(JSON.parse(ask("sha256", [...new Uint8Array(d.buffer ?? d)]))).buffer } });
      addEventListener("error", (e) => window.webkit.messageHandlers.fini.postMessage({ trouble: String(e.message) + " " + (e.filename ?? "") + ":" + e.lineno }));
      addEventListener("unhandledrejection", (e) => window.webkit.messageHandlers.fini.postMessage({ trouble: String(e.reason?.stack ?? e.reason) }));
    })();
    """

    #if DEBUG
    /// Weather and results for the store's pictures, by what they are for (Store.key).
    private let pretend = (ProcessInfo.processInfo.environment["FINI_READINGS"].flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) }) as? [String: Json] ?? [:]
    #endif

    override func viewDidLoad() {
        super.viewDidLoad()
        #if DEBUG
        let given = ProcessInfo.processInfo.environment
        if let seed = given["FINI_STATE"] { store.saveState(seed) }
        store.shift = Double(given["FINI_SHIFT"] ?? "") ?? 0
        for (key, r) in pretend { store.save(reading: r.merging(["at": Date().timeIntervalSince1970 * 1000]) { $1 }, key) }
        #endif
        view.backgroundColor = UIColor(named: "Sky")
        web.frame = view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(web)
        for n in [UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardWillHideNotification] { NotificationCenter.default.addObserver(self, selector: #selector(keys), name: n, object: nil) }
        store.counts = Room.released
        NotificationCenter.default.addObserver(self, selector: #selector(leftApple), name: ASAuthorizationAppleIDProvider.credentialRevokedNotification, object: nil)
        web.load(URLRequest(url: Room.home))
        countWidgets()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        event("insets")
    }

    @objc private func keys(_ n: Notification) {
        let to = (n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect).map { view.convert($0, from: nil) } ?? .zero
        keyboard = n.name == UIResponder.keyboardWillHideNotification ? 0 : max(0, view.bounds.maxY - to.minY)
        event("insets")
    }
    /// The page makes room for the keyboard itself. Without this, the phone pushes the whole page up as well.
    func scrollViewDidScroll(_ s: UIScrollView) { if s.contentOffset != .zero { s.contentOffset = .zero } }
    func viewForZooming(in s: UIScrollView) -> UIView? { nil }

    func event(_ name: String) {
        if name == "resume" { countWidgets() }
        web.evaluateJavaScript("window.__finiEvent&&window.__finiEvent('\(name)')")
    }

    func away() {
        event("pause")
        redraw?.cancel()
        WidgetCenter.shared.reloadAllTimelines()
    }

    private func countWidgets() {
        WidgetCenter.shared.getCurrentConfigurations { found in
            let n = (try? found.get().count) ?? 0
            DispatchQueue.main.async { if self.widgets != n { self.widgets = n; self.event("insets") } }
        }
    }

    // ---- coming in from the widget, or back from signing in

    func opened(_ url: URL) {
        guard url.scheme == "finiboo" else { return }
        // A widget can only open its own app, so its credits come by here.
        if url.host == "coins" { return UIApplication.shared.open(URL(string: "https://www.coinlore.com/")!) }
        if url.host == "scores" { return UIApplication.shared.open(URL(string: "https://sportscore.com/")!) }
        if url.host == "open" {
            let asked = Dictionary((URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []).map { ($0.name, $0.value ?? "") }, uniquingKeysWith: { a, _ in a })
            openFini = Int(asked["fini"] ?? "") ?? 0
            openPanel = asked["panel"] ?? ""
            openTown = asked["town"] ?? ""
        } else { back = url.absoluteString }
        event("open")
    }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = a.request.url, url.scheme != Files.scheme, url.scheme != "about", url.scheme != "blob" else { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        if url.path == "/auth/v1/authorize" { signIn(url) } else if a.navigationType == .linkActivated || a.targetFrame?.isMainFrame != false { UIApplication.shared.open(url) }
    }
    /// Links that ask for a new window.
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = a.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }
    /// Apple's own sheet for signing in with somebody else's page: it comes back here by itself, and the app never sees the password.
    private func signIn(_ url: URL) {
        signing = ASWebAuthenticationSession(url: url, callbackURLScheme: "finiboo") { [weak self] back, _ in if let back { self?.opened(back) } }
        signing?.presentationContextProvider = self
        signing?.start()
    }
    func presentationAnchor(for s: ASWebAuthenticationSession) -> ASPresentationAnchor { view.window ?? ASPresentationAnchor() }

    // Sign in with Apple. Only an email address is asked for, and Apple lets them hide the real one. The page swaps what comes back for a session.
    private func apple(_ id: NSNumber, _ nonce: String) {
        if let asked { answer(asked, "") }
        asked = id
        let r = ASAuthorizationAppleIDProvider().createRequest()
        r.requestedScopes = [.email]
        r.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
        let c = ASAuthorizationController(authorizationRequests: [r])
        c.delegate = self
        c.presentationContextProvider = self
        c.performRequests()
    }
    func presentationAnchor(for c: ASAuthorizationController) -> ASPresentationAnchor { view.window ?? ASPresentationAnchor() }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization a: ASAuthorization) {
        let token = (a.credential as? ASAuthorizationAppleIDCredential)?.identityToken.map { String(decoding: $0, as: UTF8.self) }
        if let id = asked { answer(id, token ?? ["error": "no token"]) }
        asked = nil
    }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithError e: Error) {
        if let id = asked { answer(id, (e as? ASAuthorizationError)?.code == .canceled ? "" : ["error": e.localizedDescription]) }
        asked = nil
    }
    /// They took Finiboo off their Apple Account, in the phone's settings.
    @objc private func leftApple() { DispatchQueue.main.async { self.event("left-apple") } }

    /// The phone stops a page that uses too much memory in the background.
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.load(URLRequest(url: Room.home)) }

    // ---- what the page asks

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt what: String, defaultText: String?, initiatedByFrame f: WKFrameInfo, completionHandler reply: @escaping (String?) -> Void) {
        let a = (try? JSONSerialization.jsonObject(with: Data((defaultText ?? "[]").utf8))) as? [Any] ?? []
        switch what {
        case "fini:load": reply(store.stateText)
        case "fini:save": save(a.first as? String ?? ""); reply("")
        case "fini:status": reply(status())
        case "fini:done": reply(store.done())
        case "fini:haptic": haptic(a.first as? String ?? ""); reply("")
        case "fini:frames": reply(String(a.count == 2 ? store.frameCount((a[0] as? NSNumber)?.intValue ?? 0, a[1] as? String ?? "") : 0))
        case "fini:sha256": reply(sha256((a.first as? [NSNumber] ?? []).map(\.uint8Value)))
        default: reply(nil)
        }
    }

    private func save(_ text: String) {
        let was = store.state["links"] as? Json ?? [:]
        guard store.saveState(text) else { return }
        // Choosing a town in the app takes the widget there too.
        for (fini, link) in store.state["links"] as? Json ?? [:] {
            let value = { (l: Any?) in ((l as? Json)?["config"] as? Json)?["value"] as? String }
            if value(link) != value(was[fini]), let id = Int(fini) { store.town(id, nil) }
        }
        redrawSoon()
    }
    /// The page saves many times in a row.
    private func redrawSoon() {
        redraw?.cancel()
        let w = DispatchWorkItem { WidgetCenter.shared.reloadAllTimelines() }
        redraw = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: w)
    }

    private func status() -> String {
        let safe = view.safeAreaInsets, about = widgets == 1 ? store.shown : 0
        if openTown.isEmpty, about != 0 { openTown = store.town(about) } // opened from its icon: still what the widget shows
        let out: Json = ["fini": openFini, "about": about, "panel": openPanel, "town": openTown, "top": Int(safe.top), "bottom": Int(safe.bottom), "keyboard": Int(keyboard),
                         "widgets": widgets, "canPin": false, "chat": false, "back": back, "platform": "iphone", "counts": Room.released]
        openFini = 0
        openPanel = ""; openTown = ""; back = ""
        return (try? JSONSerialization.data(withJSONObject: out)).map { String(decoding: $0, as: UTF8.self) } ?? "{}"
    }

    private func haptic(_ kind: String) {
        if kind == "tick" { return UISelectionFeedbackGenerator().selectionChanged() }
        let g = UIImpactFeedbackGenerator(style: kind == "heavy" ? .heavy : .light)
        g.impactOccurred()
        if kind == "double" { DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { g.impactOccurred() } }
    }

    /// Slow things answer later through window.__finiReply.
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let body = m.body as? Json else { return }
        if let trouble = body["trouble"] as? String { return NSLog("Finiboo page: %@", trouble) }
        guard let id = body["id"] as? NSNumber, let method = body["method"] as? String, let a = (try? JSONSerialization.jsonObject(with: Data((body["json"] as? String ?? "").utf8))) as? Json else { return }
        if method == "frame" {
            album.async { [store] in
                do {
                    try store.saveFrame((a["fini"] as? NSNumber)?.intValue ?? 0, a["mood"] as? String ?? "", (a["i"] as? NSNumber)?.intValue ?? -1, a["data"] as? String ?? "")
                    self.answer(id, true)
                } catch { self.answer(id, ["error": error.localizedDescription]) }
            }
            return
        }
        if method == "apple" { return apple(id, a["nonce"] as? String ?? "") }
        #if DEBUG
        if method == "read", let r = pretend[Store.key((a["fini"] as? NSNumber)?.intValue ?? 0, a)] { return answer(id, r) }
        #endif
        Task {
            do {
                switch method {
                case "read":
                    var ask = a
                    ask["phone"] = await Phone.now
                    ask["now"] = Date().timeIntervalSince1970 * 1000
                    let r = try await Core.shared.ask("read", ask) as? Json ?? [:], fini = (a["fini"] as? NSNumber)?.intValue ?? 0
                    if fini != 0 { store.save(reading: r, Store.key(fini, a)); await MainActor.run { redrawSoon() } }
                    answer(id, r)
                case "search", "look": answer(id, try await Core.shared.ask(method, a.merging(["now": Date().timeIntervalSince1970 * 1000]) { $1 }))
                default: throw Core.Trouble(why: "off")
                }
            } catch { answer(id, ["error": error.localizedDescription]) }
        }
    }

    private func answer(_ id: NSNumber, _ v: Any) {
        guard let data = try? JSONSerialization.data(withJSONObject: v, options: .fragmentsAllowed) else { return }
        // The page may have just started again, and not be listening yet.
        let js = "window.__finiReply?.(\(id),\(String(decoding: data, as: UTF8.self)))"
        DispatchQueue.main.async { self.web.evaluateJavaScript(js) }
    }
}
