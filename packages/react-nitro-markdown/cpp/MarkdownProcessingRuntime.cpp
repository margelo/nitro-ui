#include "MarkdownProcessingRuntime.hpp"
#include "MarkdownProcessingSource.hpp"

namespace margelo::nitro::markdown {

namespace {
std::unique_ptr<facebook::hermes::HermesRuntime> createRuntime() {
  const auto config = ::hermes::vm::RuntimeConfig::Builder()
                          .withES6BlockScoping(true)
                          .withES6Proxy(true)
                          .withIntl(true)
                          .build();
  return facebook::hermes::makeHermesRuntime(config);
}

facebook::jsi::Function loadProcessorFactory(facebook::jsi::Runtime& runtime) {
  const auto source = std::make_shared<facebook::jsi::StringBuffer>(markdownProcessingSource);
  runtime.evaluateJavaScript(source, "markdown-processing.js");
  return runtime.global().getPropertyAsFunction(runtime, "createMarkdownProcessor");
}
} // namespace

MarkdownProcessingRuntime::MarkdownProcessingRuntime() : _runtime(createRuntime()), _createProcessor(loadProcessorFactory(*_runtime)) {}

std::vector<std::string> MarkdownProcessingRuntime::process(const std::string& markdown, bool streaming,
                                                         const std::shared_ptr<std::atomic<uint64_t>>& revision) {
  std::erase_if(_processors, [](const auto& entry) { return entry.first.expired(); });
  const Owner owner(revision);
  auto processor = _processors.find(owner);
  if (processor == _processors.end()) {
    auto created = _createProcessor.call(*_runtime);
    auto function = created.getObject(*_runtime).getFunction(*_runtime);
    processor = _processors.emplace(owner, std::move(function)).first;
  }
  auto input = facebook::jsi::String::createFromUtf8(*_runtime, markdown);
  auto result = processor->second.call(*_runtime, input, streaming);
  auto array = result.getObject(*_runtime).getArray(*_runtime);
  const auto count = array.size(*_runtime);
  std::vector<std::string> blocks;
  blocks.reserve(count);
  for (size_t index = 0; index < count; index++) {
    auto block = array.getValueAtIndex(*_runtime, index);
    blocks.push_back(block.getString(*_runtime).utf8(*_runtime));
  }
  return blocks;
}

} // namespace margelo::nitro::markdown
