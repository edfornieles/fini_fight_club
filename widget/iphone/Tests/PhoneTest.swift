import XCTest

/// Uses the app and the widget on a simulated iPhone the way a person would, and keeps pictures. scripts/iphone.sh runs these in order.
final class PhoneTest: XCTestCase {
    private let app = XCUIApplication(), home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    private let folder = URL(fileURLWithPath: ProcessInfo.processInfo.environment["SHOTS"] ?? "/tmp/finiboo-shots")

    override func setUp() { continueAfterFailure = true; try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) }

    private func shot(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: folder.appendingPathComponent("\(name).png")) }
    private func wait(_ s: Double) { Thread.sleep(forTimeInterval: s) }
    private func says(_ t: String) -> XCUIElement { app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", t)).firstMatch }

    /// From the first question to a Finiboo at home, by hand.
    func test1Begin() {
        app.launch()
        let old = says("14 or over")
        XCTAssertTrue(old.waitForExistence(timeout: 90))
        shot("01-age")
        old.tap()
        wait(20)
        shot("02-pack")
        for i in 0..<5 where !says("turn it over").exists { app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.42)).tap(); wait(12); if i == 0 { shot("03-rip") } }
        shot("04-card")
    }

    /// Someone who has been here a while. The state comes with the launch. It stays open while the widget's pictures are taken.
    func test2AtHome() {
        app.launchEnvironment["FINI_STATE"] = ProcessInfo.processInfo.environment["FINI_STATE"] ?? "{}"
        app.launch()
        wait(40)
        shot("10-home")
        wait(Double(ProcessInfo.processInfo.environment["PHOTOS"] ?? "240") ?? 240)
        shot("11-home-later")
        XCTAssertTrue(app.webViews.buttons["Chat"].waitForExistence(timeout: 10))
        // By where it is: while the page draws itself again, a button can be there one moment and not found the next.
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.935, dy: 0.733)).tap()
        wait(3)
        shot("12-chat")
    }

    /// Puts a widget on the home screen: hold an empty part of it, Edit, Add Widget, and look for ours.
    private func add(_ swipes: Int) {
        XCUIDevice.shared.press(.home)
        wait(2)
        home.swipeLeft()
        wait(2)
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72)).press(forDuration: 2.5)
        wait(2)
        let edit = home.buttons["Edit"]
        if edit.waitForExistence(timeout: 5) { edit.tap(); wait(1) }
        shot("20-edit-\(swipes)")
        let add = home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).firstMatch
        if add.waitForExistence(timeout: 5) { add.tap() } else { XCTFail(home.debugDescription) }
        let search = home.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 20))
        search.tap()
        search.typeText("Finiboo")
        wait(3)
        shot("21-search-\(swipes)")
        let ours = home.cells.matching(NSPredicate(format: "label CONTAINS 'Finiboo'")).firstMatch
        if ours.waitForExistence(timeout: 10) { ours.tap() } else { home.staticTexts["Finiboo"].firstMatch.tap() }
        wait(4)
        for _ in 0..<swipes { home.swipeLeft(); wait(1.5) }
        shot("22-gallery-\(swipes)")
        home.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).firstMatch.tap()
        wait(3)
        let done = home.buttons["Done"]
        if done.exists { done.tap() } else { XCUIDevice.shared.press(.home) }
        wait(6)
    }

    func test3Large() {
        add(2)
        shot("30-widget-large")
        wait(1)
        shot("31-widget-large-later")
        let pat = home.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Pat '")).firstMatch
        XCTAssertTrue(pat.waitForExistence(timeout: 10), home.debugDescription)
        pat.tap()
        wait(1)
        shot("32-pat")
        wait(6)
        shot("33-after-pat")
        home.buttons["Feed"].firstMatch.tap()
        wait(1)
        shot("34-feed")
        wait(6)
        let pin = home.buttons["Next place"].firstMatch
        XCTAssertTrue(pin.exists)
        if pin.exists { pin.tap(); wait(8); shot("35-next-town") }
    }

    func test4Others() {
        add(1)
        shot("40-with-medium")
        add(0)
        shot("41-with-small")
    }
}
