import CoreMotion
import ExpoModulesCore

/**
 * TITAN's own pedometer on iPhone (E5): Core Motion's step counts, read on the device, with no HealthKit and no third party.
 *
 * Unlike Android's counter (a cumulative total since boot), iOS answers "how many steps between two instants" and keeps about seven
 * days of history itself. So this module speaks in local days:
 *  - `readDaysAsync(n)` answers the steps of each of the last `n` local days (today: midnight to now), so steps taken while TITAN was
 *    closed are recovered exactly when it opens, within what iOS keeps;
 *  - the `onSteps` event streams today's count (since local midnight) while the app is in the foreground; at midnight the stream
 *    restarts on the new day, so a day's count never runs into the next one.
 * Nothing runs when the app is not open: no background mode, no HealthKit, nothing leaves the phone from here.
 * The motion prompt appears the first time a count is asked (`requestPermissionAsync`), never before TITAN's own explanation.
 */
public class TitanPedometerModule: Module {
  private let pedometer = CMPedometer()
  private var streamingDay: Date?
  private var dayObserver: NSObjectProtocol?

  private var calendar: Calendar { Calendar.autoupdatingCurrent }

  private static func status() -> String {
    switch CMPedometer.authorizationStatus() {
    case .authorized: return "authorized"
    case .denied: return "denied"
    case .restricted: return "restricted"
    case .notDetermined: return "notDetermined"
    @unknown default: return "notDetermined"
    }
  }

  private static func ms(_ date: Date) -> Double {
    (date.timeIntervalSince1970 * 1000).rounded()
  }

  private func startStreaming() {
    let today = calendar.startOfDay(for: Date())
    if streamingDay == today { return }
    pedometer.stopUpdates()
    streamingDay = today
    pedometer.startUpdates(from: today) { [weak self] data, _ in
      guard let self = self, let data = data else { return }
      // Midnight passed while streaming: what follows belongs to the new day, so the stream restarts from it.
      if !self.calendar.isDate(data.startDate, inSameDayAs: Date()) {
        DispatchQueue.main.async { self.restartStreaming() }
        return
      }
      self.sendEvent("onSteps", [
        "start": Self.ms(data.startDate),
        "steps": data.numberOfSteps.doubleValue,
        "at": Self.ms(Date()),
      ])
    }
    if dayObserver == nil {
      dayObserver = NotificationCenter.default.addObserver(forName: .NSCalendarDayChanged, object: nil, queue: .main) { [weak self] _ in
        self?.restartStreaming()
      }
    }
  }

  private func restartStreaming() {
    guard streamingDay != nil else { return }
    streamingDay = nil
    startStreaming()
  }

  private func stopStreaming() {
    pedometer.stopUpdates()
    streamingDay = nil
    if let observer = dayObserver {
      NotificationCenter.default.removeObserver(observer)
      dayObserver = nil
    }
  }

  public func definition() -> ModuleDefinition {
    Name("TitanPedometer")

    Events("onSteps")

    Function("isAvailable") { () -> Bool in
      CMPedometer.isStepCountingAvailable()
    }

    Function("authorizationStatus") { () -> String in
      Self.status()
    }

    // The first count asked makes iOS show its "Motion & Fitness" prompt; the answer is the status once the person has chosen.
    AsyncFunction("requestPermissionAsync") { (promise: Promise) in
      guard CMPedometer.isStepCountingAvailable() else {
        promise.resolve("unavailable")
        return
      }
      guard CMPedometer.authorizationStatus() == .notDetermined else {
        promise.resolve(Self.status())
        return
      }
      let now = Date()
      self.pedometer.queryPedometerData(from: now.addingTimeInterval(-60), to: now) { _, _ in
        promise.resolve(Self.status())
      }
    }

    // Steps of each of the last `days` local days (1 to 7), oldest first. A day iOS cannot answer for is left out, never set to 0.
    AsyncFunction("readDaysAsync") { (days: Int, promise: Promise) in
      guard CMPedometer.isStepCountingAvailable() else {
        promise.reject("ERR_UNAVAILABLE", "No step counting on this device")
        return
      }
      guard CMPedometer.authorizationStatus() == .authorized else {
        promise.reject("ERR_NOT_AUTHORIZED", "Motion & Fitness access is not granted")
        return
      }
      let count = max(1, min(days, 7))
      let now = Date()
      let today = self.calendar.startOfDay(for: now)
      let group = DispatchGroup()
      let lock = NSLock()
      var rows: [[String: Double]] = []
      for offset in 0..<count {
        guard let start = self.calendar.date(byAdding: .day, value: -offset, to: today),
              let next = self.calendar.date(byAdding: .day, value: 1, to: start) else { continue }
        let end = min(next, now)
        group.enter()
        self.pedometer.queryPedometerData(from: start, to: end) { data, _ in
          if let data = data {
            lock.lock()
            rows.append(["start": Self.ms(start), "steps": data.numberOfSteps.doubleValue])
            lock.unlock()
          }
          group.leave()
        }
      }
      group.notify(queue: .main) {
        promise.resolve(rows.sorted { ($0["start"] ?? 0) < ($1["start"] ?? 0) })
      }
    }

    OnStartObserving {
      self.startStreaming()
    }

    OnStopObserving {
      self.stopStreaming()
    }

    OnDestroy {
      self.stopStreaming()
    }
  }
}
