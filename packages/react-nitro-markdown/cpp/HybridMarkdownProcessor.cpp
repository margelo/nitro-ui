#include <ReactNitroMarkdown/HybridMarkdownProcessor.hpp>
#include "MarkdownProcessingWorker.hpp"

namespace margelo::nitro::markdown {

HybridMarkdownProcessor::HybridMarkdownProcessor()
    : _revision(std::make_shared<std::atomic<uint64_t>>(0)) {}

HybridMarkdownProcessor::~HybridMarkdownProcessor() {
  cancel();
}

Promise<std::optional<std::vector<std::string>>> HybridMarkdownProcessor::process(const std::string& markdown, bool streaming) {
  const auto revision = _revision->fetch_add(1, std::memory_order_relaxed) + 1;
  return MarkdownProcessingWorker::shared().process(markdown, streaming, _revision, revision);
}

void HybridMarkdownProcessor::cancel() {
  _revision->fetch_add(1, std::memory_order_relaxed);
}

} // namespace margelo::nitro::markdown
