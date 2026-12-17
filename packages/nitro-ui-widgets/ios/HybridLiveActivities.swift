import Foundation
#if canImport(ActivityKit)
public import ActivityKit
#endif
internal import NitroModules

#if canImport(ActivityKit)
/// The one attributes type every Live Activity uses. JavaScript in the widget extension renders the
/// activity from the kind and the JSON, so a server can push plain data: `{"json": "{...}"}`.
@available(iOS 16.1, *)
public struct NitroActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    public var json: String

    public init(json: String) {
      self.json = json
    }
  }

  public var kind: String
  public var json: String

  public init(kind: String, json: String) {
    self.kind = kind
    self.json = json
  }
}
#endif

final class HybridLiveActivities: HybridLiveActivitiesSpec {
  static func areEnabled() throws -> Bool {
    #if canImport(ActivityKit)
    if #available(iOS 16.2, *) {
      return ActivityAuthorizationInfo().areActivitiesEnabled
    }
    #endif
    return false
  }

  static func start(kind: String, attributes: String, state: String, options: LiveActivityStartOptions) throws -> String {
    #if canImport(ActivityKit)
    if #available(iOS 16.2, *) {
      let content = ActivityContent(
        state: NitroActivityAttributes.ContentState(json: state),
        staleDate: options.staleDate.map { Date(timeIntervalSince1970: $0 / 1000) },
        relevanceScore: options.relevanceScore ?? 0
      )
      let activity = try Activity.request(
        attributes: NitroActivityAttributes(kind: kind, json: attributes),
        content: content,
        pushType: options.push ? .token : nil
      )
      LiveActivityObservers.observe(activity)
      return activity.id
    }
    #endif
    throw LiveActivityError(description: "Live Activities need iOS 16.2 or later.")
  }

  static func update(id: String, state: String, staleDate: Double?, alertTitle: String?, alertBody: String?) throws -> any Promise<Void> {
    #if canImport(ActivityKit)
    if #available(iOS 16.2, *) {
      let activity = try find(id)
      let content = ActivityContent(
        state: NitroActivityAttributes.ContentState(json: state),
        staleDate: staleDate.map { Date(timeIntervalSince1970: $0 / 1000) }
      )
      var alert: AlertConfiguration?
      if let alertTitle {
        alert = AlertConfiguration(title: "\(alertTitle)", body: "\(alertBody ?? "")", sound: .default)
      }
      let promise: any Promise<Void> = .async {
        await activity.update(content, alertConfiguration: alert)
      }
      return promise
    }
    #endif
    throw LiveActivityError(description: "Live Activities need iOS 16.2 or later.")
  }

  static func end(id: String, state: String?, dismissal: LiveActivityDismissal, dismissalDate: Double?) throws -> any Promise<Void> {
    #if canImport(ActivityKit)
    if #available(iOS 16.2, *) {
      let activity = try find(id)
      let content = state.map { ActivityContent(state: NitroActivityAttributes.ContentState(json: $0), staleDate: nil) }
      let policy: ActivityUIDismissalPolicy
      switch dismissal {
      case .default: policy = .default
      case .immediate: policy = .immediate
      case .after: policy = .after(Date(timeIntervalSince1970: (dismissalDate ?? 0) / 1000))
      }
      let promise: any Promise<Void> = .async {
        await activity.end(content, dismissalPolicy: policy)
      }
      return promise
    }
    #endif
    throw LiveActivityError(description: "Live Activities need iOS 16.2 or later.")
  }

  static func list() throws -> [LiveActivityInfo] {
    #if canImport(ActivityKit)
    if #available(iOS 16.2, *) {
      return Activity<NitroActivityAttributes>.activities.map { activity in
        LiveActivityInfo(
          id: activity.id,
          kind: activity.attributes.kind,
          status: LiveActivityStatus(activity.activityState),
          attributes: activity.attributes.json,
          state: activity.content.state.json
        )
      }
    }
    #endif
    return []
  }

  static func setOnPushToken(listener: any Callback<(String, String), Void>) throws {
    #if canImport(ActivityKit)
    if #available(iOS 16.2, *) {
      let alreadyObserved = LiveActivityObservers.setPushTokenListener { id, token in
        listener.callAndForget(id, token)
      }
      LiveActivityObservers.start()
      // Newly observed activities receive their current token from pushTokenUpdates; only replay for already-observed ones.
      for activity in Activity<NitroActivityAttributes>.activities where alreadyObserved.contains(activity.id) {
        if let token = activity.pushToken { listener.callAndForget(activity.id, token.hexString) }
      }
    }
    #endif
  }

  static func setOnPushToStartToken(listener: any Callback<(String), Void>) throws {
    #if canImport(ActivityKit)
    if #available(iOS 17.2, *) {
      LiveActivityObservers.setPushToStartTask(Task {
        for await data in Activity<NitroActivityAttributes>.pushToStartTokenUpdates {
          listener.callAndForget(data.hexString)
        }
      })
    }
    #endif
  }

  static func setOnStatusChange(listener: any Callback<(String, LiveActivityStatus), Void>) throws {
    #if canImport(ActivityKit)
    if #available(iOS 16.2, *) {
      LiveActivityObservers.setStatusListener { id, status in
        listener.callAndForget(id, status)
      }
      LiveActivityObservers.start()
    }
    #endif
  }

  #if canImport(ActivityKit)
  @available(iOS 16.2, *)
  private static func find(_ id: String) throws -> Activity<NitroActivityAttributes> {
    guard let activity = Activity<NitroActivityAttributes>.activities.first(where: { $0.id == id }) else {
      throw LiveActivityError(description: "No Live Activity has the id \(id). It may have ended.")
    }
    return activity
  }
  #endif
}

#if canImport(ActivityKit)
/// Follows each activity's push token and status, including activities a push started.
@available(iOS 16.2, *)
enum LiveActivityObservers {
  nonisolated(unsafe) private static var onPushToken: ((String, String) -> Void)?
  nonisolated(unsafe) private static var onStatus: ((String, LiveActivityStatus) -> Void)?
  nonisolated(unsafe) private static var pushToStart: Task<Void, Never>?
  nonisolated(unsafe) private static var observed: [String: [Task<Void, Never>]] = [:]
  nonisolated(unsafe) private static var updates: Task<Void, Never>?
  private static let lock = NSLock()

  static func setPushTokenListener(_ listener: @escaping (String, String) -> Void) -> Set<String> {
    lock.lock()
    defer { lock.unlock() }
    onPushToken = listener
    return Set(observed.keys)
  }

  static func setStatusListener(_ listener: @escaping (String, LiveActivityStatus) -> Void) {
    lock.lock()
    onStatus = listener
    lock.unlock()
  }

  static func setPushToStartTask(_ task: Task<Void, Never>) {
    lock.lock()
    let previous = pushToStart
    pushToStart = task
    lock.unlock()
    previous?.cancel()
  }

  private static func currentPushTokenListener() -> ((String, String) -> Void)? {
    lock.lock()
    defer { lock.unlock() }
    return onPushToken
  }

  private static func currentStatusListener() -> ((String, LiveActivityStatus) -> Void)? {
    lock.lock()
    defer { lock.unlock() }
    return onStatus
  }

  static func start() {
    lock.lock()
    let first = updates == nil
    if first {
      updates = Task {
        for await activity in Activity<NitroActivityAttributes>.activityUpdates {
          observe(activity)
        }
      }
    }
    lock.unlock()
    for activity in Activity<NitroActivityAttributes>.activities { observe(activity) }
  }

  static func observe(_ activity: Activity<NitroActivityAttributes>) {
    lock.lock()
    defer { lock.unlock() }
    if observed[activity.id] != nil { return }
    let id = activity.id
    let tokens = Task {
      for await data in activity.pushTokenUpdates {
        currentPushTokenListener()?(id, data.hexString)
      }
    }
    let states = Task {
      for await state in activity.activityStateUpdates {
        currentStatusListener()?(id, LiveActivityStatus(state))
        if state == .dismissed {
          forget(id)
          return
        }
      }
      forget(id)
    }
    observed[id] = [tokens, states]
  }

  private static func forget(_ id: String) {
    lock.lock()
    let tasks = observed.removeValue(forKey: id)
    lock.unlock()
    tasks?.forEach { $0.cancel() }
  }
}

@available(iOS 16.2, *)
extension LiveActivityStatus {
  init(_ state: ActivityState) {
    switch state {
    case .active: self = .active
    case .ended: self = .ended
    case .dismissed: self = .dismissed
    case .stale: self = .stale
    @unknown default: self = .pending
    }
  }
}

extension Data {
  var hexString: String {
    map { String(format: "%02x", $0) }.joined()
  }
}
#endif

struct LiveActivityError: Error, CustomStringConvertible {
  let description: String
}
