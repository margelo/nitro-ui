import Foundation

let args = CommandLine.arguments
if args.count >= 3 && args[1] == "task" {
  do {
    let url = try WebSocketURL.parse(args[2])
    let task = URLSession.shared.webSocketTask(with: url)
    print("TASK_OK\t\(args[2])\t\(task.originalRequest?.url?.absoluteString ?? "nil")")
    exit(0)
  } catch {
    print("TASK_PARSE_REJECT\t\(args[2])")
    exit(3)
  }
}
let text = try String(contentsOfFile: args[2], encoding: .utf8)
for u in text.split(separator: "\n").map(String.init) where !u.isEmpty {
  do {
    let r = try WebSocketURL.parse(u)
    print("ACCEPT\t\(u)\t\(r.absoluteString)\tscheme=\(r.scheme ?? "nil") host=\(r.host ?? "nil") port=\(r.port.map { String($0) } ?? "nil") path=\(r.path) query=\(r.query ?? "nil") user=\(r.user ?? "nil")")
  } catch {
    print("REJECT\t\(u)")
  }
}
