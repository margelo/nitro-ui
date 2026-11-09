#include "MarkdownProcessingWorker.hpp"
#include "MarkdownProcessingRuntime.hpp"
#include <exception>
#include <variant>

namespace margelo::nitro::markdown {

namespace {
using RuntimeResult = std::variant<MarkdownProcessingRuntime, std::exception_ptr>;

RuntimeResult createRuntime() {
  try {
    return RuntimeResult(std::in_place_type<MarkdownProcessingRuntime>);
  } catch (...) {
    return std::current_exception();
  }
}
} // namespace

MarkdownProcessingWorker& MarkdownProcessingWorker::shared() {
  static MarkdownProcessingWorker worker;
  return worker;
}

MarkdownProcessingWorker::MarkdownProcessingWorker() : _thread([this] { run(); }) {}

MarkdownProcessingWorker::~MarkdownProcessingWorker() {
  {
    std::lock_guard lock(_mutex);
    _stopping = true;
  }
  _condition.notify_one();
  _thread.join();
}

bool MarkdownProcessingWorker::Request::isCurrent() const {
  return revision->load(std::memory_order_relaxed) == expectedRevision;
}

Promise<std::optional<std::vector<std::string>>> MarkdownProcessingWorker::process(std::string markdown, bool streaming,
                                                               std::shared_ptr<std::atomic<uint64_t>> revision,
                                                               uint64_t expectedRevision) {
  auto promise = Promise<std::optional<std::vector<std::string>>>::pending();
  Request request{std::move(markdown), streaming, std::move(revision), expectedRevision, promise};
  std::optional<Request> superseded;
  {
    std::lock_guard lock(_mutex);
    const auto pending = _pending.find(request.revision.get());
    if (pending == _pending.end()) {
      const auto iterator = _requests.insert(_requests.end(), std::move(request));
      _pending.emplace(iterator->revision.get(), iterator);
    } else {
      superseded.emplace(std::move(*pending->second));
      *pending->second = std::move(request);
    }
  }
  if (superseded) {
    superseded->promise.resolve(std::nullopt);
  }
  _condition.notify_one();
  return promise;
}

std::optional<MarkdownProcessingWorker::Request> MarkdownProcessingWorker::nextRequest() {
  std::unique_lock lock(_mutex);
  _condition.wait(lock, [this] { return _stopping || _requests.empty() == false; });
  if (_requests.empty()) {
    return std::nullopt;
  }
  auto request = std::move(_requests.front());
  _requests.pop_front();
  _pending.erase(request.revision.get());
  return request;
}

void MarkdownProcessingWorker::run() {
  auto runtime = createRuntime();
  while (auto request = nextRequest()) {
    if (request->isCurrent() == false) {
      request->promise.resolve(std::nullopt);
      continue;
    }
    if (const auto error = std::get_if<std::exception_ptr>(&runtime)) {
      auto rejection = *error;
      request->promise.reject(std::move(rejection));
      continue;
    }
    try {
      auto result = std::get<MarkdownProcessingRuntime>(runtime).process(request->markdown, request->streaming, request->revision);
      if (request->isCurrent()) {
        request->promise.resolve(std::move(result));
      } else {
        request->promise.resolve(std::nullopt);
      }
    } catch (...) {
      request->promise.reject(std::current_exception());
    }
  }
}

} // namespace margelo::nitro::markdown
