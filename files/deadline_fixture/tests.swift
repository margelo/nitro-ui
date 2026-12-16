import Foundation

struct OpError: Error {}

// Simulates a JavaScript promise: ignores task cancellation, resolves from a main-queue timer.
@MainActor
func uncancellable<T>(after seconds: Double, value: T, onLate: @escaping () -> Void) async -> T {
  await withCheckedContinuation { (c: CheckedContinuation<T, Never>) in
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds) {
      onLate()
      c.resume(returning: value)
    }
  }
}

var failures = 0
func check(_ cond: Bool, _ name: String, _ detail: String = "") {
  print((cond ? "PASS " : "FAIL ") + name + (detail.isEmpty ? "" : " -- " + detail))
  if !cond { failures += 1 }
}

@MainActor
func runAll() async {
  let clock = ContinuousClock()

  // 1. fast operation
  do {
    let start = clock.now
    let v = try await withDeadline(.seconds(1), kind: "Fast") { () async throws -> Int in
      await uncancellable(after: 0.05, value: 42, onLate: {})
    }
    let e = clock.now - start
    check(v == 42 && e < .milliseconds(800), "fast op returns value", "v=\(v) elapsed=\(e)")
  } catch { check(false, "fast op returns value", "threw \(error)") }

  // 2. slow non-cancellable operation times out, main actor stays responsive
  var lateFired = false
  var ticks = 0
  let ticker = Task { @MainActor in
    while !Task.isCancelled { ticks += 1; try? await Task.sleep(for: .milliseconds(20)) }
  }
  do {
    let start = clock.now
    _ = try await withDeadline(.milliseconds(300), kind: "Slow") { () async throws -> Int in
      await uncancellable(after: 2.0, value: 7, onLate: { lateFired = true })
    }
    check(false, "slow op times out", "returned a value")
  } catch let err as WidgetRenderError {
    check(err.description.contains("Slow") && err.description.contains("didn't finish"), "slow op throws timeout error", err.description)
  } catch { check(false, "slow op throws timeout error", "other error \(error)") }
  ticker.cancel()
  check(ticks >= 5, "main actor not blocked during wait", "ticks=\(ticks)")

  // 2b. timing
  do {
    let start = clock.now
    _ = try? await withDeadline(.milliseconds(300), kind: "Slow2") { () async throws -> Int in
      await uncancellable(after: 2.0, value: 7, onLate: {})
    }
    let e = clock.now - start
    check(e >= .milliseconds(280) && e < .milliseconds(1200), "timeout fires near deadline", "elapsed=\(e)")
  }

  // 3. operation error propagates
  do {
    _ = try await withDeadline(.seconds(1), kind: "Throws") { () async throws -> Int in throw OpError() }
    check(false, "op error propagates", "returned")
  } catch is OpError { check(true, "op error propagates") } catch { check(false, "op error propagates", "\(error)") }

  // 4. 50 concurrent mixed calls
  var ok = 0, timedOut = 0, other = 0
  await withTaskGroup(of: Int.self) { group in
    for i in 0..<50 {
      group.addTask { @MainActor in
        do {
          _ = try await withDeadline(.milliseconds(200), kind: "C\(i)") { () async throws -> Int in
            await uncancellable(after: i % 2 == 0 ? 0.01 : 0.6, value: i, onLate: {})
          }
          return 0
        } catch is WidgetRenderError { return 1 } catch { return 2 }
      }
    }
    for await r in group { if r == 0 { ok += 1 } else if r == 1 { timedOut += 1 } else { other += 1 } }
  }
  check(ok == 25 && timedOut == 25 && other == 0, "concurrent mixed calls", "ok=\(ok) timedOut=\(timedOut) other=\(other)")

  // 5. zero deadline with immediate op: must not crash
  _ = try? await withDeadline(.zero, kind: "Zero") { () async throws -> Int in 1 }
  check(true, "zero deadline no crash")

  // 6. late results arrive after the timeout; a double resume would trap here
  try? await Task.sleep(for: .seconds(2.5))
  check(lateFired, "late result delivered after timeout without trap", "lateFired=\(lateFired)")
}

await runAll()
print(failures == 0 ? "ALL PASSED" : "FAILURES: \(failures)")
exit(failures == 0 ? 0 : 1)
