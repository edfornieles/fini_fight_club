import UIKit

/// The phone's own battery.
enum Phone {
    @MainActor static var now: Json {
        UIDevice.current.isBatteryMonitoringEnabled = true
        let level = UIDevice.current.batteryLevel, state = UIDevice.current.batteryState
        return ["battery": level < 0 ? 100 : Int((level * 100).rounded()), "charging": state == .charging || state == .full]
    }
}
