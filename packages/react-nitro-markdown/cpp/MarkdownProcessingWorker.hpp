#pragma once

#include <NitroModules/Promise.hpp>
#include <atomic>
#include <condition_variable>
#include <cstdint>
#include <list>
#include <memory>
#include <mutex>
#include <optional>
#include <string>
#include <thread>
#include <unordered_map>
#include <vector>

namespace margelo::nitro::markdown {

class MarkdownProcessingWorker final {
public:
  static MarkdownProcessingWorker& shared();
  ~MarkdownProcessingWorker();

  Promise<std::optional<std::vector<std::string>>> process(std::string markdown, bool streaming,
                                            std::shared_ptr<std::atomic<uint64_t>> revision,
                                            uint64_t expectedRevision);

private:
  struct Request {
    std::string markdown;
    bool streaming;
    std::shared_ptr<std::atomic<uint64_t>> revision;
    uint64_t expectedRevision;
    Promise<std::optional<std::vector<std::string>>> promise;

    bool isCurrent() const;
  };

  MarkdownProcessingWorker();
  std::optional<Request> nextRequest();
  void run();

  // The app thread submits snapshots; the worker thread removes them.
  std::mutex _mutex;
  std::condition_variable _condition;
  std::list<Request> _requests;
  std::unordered_map<std::atomic<uint64_t>*, std::list<Request>::iterator> _pending;
  bool _stopping = false;
  std::thread _thread;
};

} // namespace margelo::nitro::markdown
