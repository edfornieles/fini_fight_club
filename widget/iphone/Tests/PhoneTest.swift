import XCTest

/// Uses the app and the widget on a simulated iPhone the way a person would, and keeps pictures. scripts/iphone.sh runs these in order.
final class PhoneTest: XCTestCase {
    private let app = XCUIApplication(), home = XCUIApplication(bundleIdentifier: "com.apple.springboard"), given = ProcessInfo.processInfo.environment
    private let folder = URL(fileURLWithPath: ProcessInfo.processInfo.environment["SHOTS"] ?? "/tmp/finiboo-shots")

    override func setUp() { continueAfterFailure = true; try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) }

    private func shot(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: folder.appendingPathComponent("\(name).png")) }
    private func wait(_ s: Double) { Thread.sleep(forTimeInterval: s) }

    // The 3D page keeps a simulated phone so busy that asking what is on it can time out. So the page is pressed by place, and the pictures tell.
    private func press(_ x: Double, _ y: Double) { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)).tap() }

    /// From the first question to a Finiboo at home, by hand.
    func test1Begin() {
        app.launch()
        wait(25)
        shot("01-age")
        press(0.5, 0.52)
        wait(20)
        shot("02-pack")
        for i in 0..<5 { press(0.5, 0.42); wait(10); shot("03-rip-\(i)") }
    }

    /// Someone who has been here a while. The state comes with the launch. It stays open while the widget's pictures are taken.
    func test2AtHome() {
        app.launchEnvironment["FINI_STATE"] = given["FINI_STATE"] ?? "{}"
        app.launch()
        wait(40)
        shot("10-home")
        wait(Double(given["PHOTOS"] ?? "") ?? 240)
        shot("11-home-later")
        press(0.935, 0.733)
        wait(3)
        shot("12-chat")
    }

    /// Puts a widget on the home screen: hold an empty part of it, Edit, Add Widget, and look for ours.
    private func add(_ swipes: Int) {
        // Twice: the first may only leave the app, and the second goes to the first page.
        XCUIDevice.shared.press(.home)
        wait(2)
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
    }

    /// None of these may open the app.
    func test4Touch() {
        XCUIDevice.shared.press(.home)
        wait(2)
        let there = { (_ what: String) in
            for i in 1...4 { self.wait(1); self.shot("\(what)-\(i)") } // its answer lasts under three seconds, and may take a while to come
            XCTAssertEqual(self.app.state == .runningForeground, false, "\(what) opened the app")
            if self.app.state == .runningForeground { XCUIDevice.shared.press(.home) }
            self.wait(5)
        }
        let pat = home.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Pat '")).firstMatch
        if !pat.waitForExistence(timeout: 5) { home.swipeLeft(); wait(2) } // that press may have gone to the first page
        XCTAssertTrue(pat.waitForExistence(timeout: 10))
        pat.tap()
        there("32-pat")
        home.buttons["Feed"].firstMatch.tap()
        there("34-feed")
        home.buttons["Next place"].firstMatch.tap()
        there("35-next-town")
    }

    func test5Others() {
        add(1)
        shot("40-with-medium")
        add(0)
        shot("41-with-small")
    }

    /// For the store's pictures: a page with nothing on it but the widget, because a second big one doesn't fit beside the apps.
    func test6Clean() {
        add(2)
        add(2)
        emptyPage()
        shot("store-page")
    }

    /// Turns to the page that has only the widget on it.
    private func emptyPage() {
        for _ in 0..<4 {
            let apps = home.icons.matching(NSPredicate(format: "label IN {'Files', 'Contacts', 'Maps', 'Calendar'}")).allElementsBoundByIndex.contains { $0.isHittable }
            if !apps { return }
            home.swipeLeft()
            wait(2)
        }
        XCTFail("every page has apps on it")
    }

    /// One of the store's pictures (scripts/iphone-store.ts).
    func test7Scene() {
        for k in ["FINI_STATE", "FINI_READINGS", "FINI_SHIFT"] { app.launchEnvironment[k] = given[k] }
        app.launch()
        wait(Double(given["WAIT"] ?? "") ?? 60)
        for at in (given["PRESS"] ?? "").split(separator: " ") {
            let p = at.split(separator: ",").compactMap { Double($0) }
            press(p[0], p[1])
            wait(p.count > 2 ? p[2] : 4)
        }
        if given["ON"] == "widget" { XCUIDevice.shared.press(.home); wait(4); emptyPage(); wait(8) }
        shot("store-\(given["SCENE"] ?? "")")
    }
}
