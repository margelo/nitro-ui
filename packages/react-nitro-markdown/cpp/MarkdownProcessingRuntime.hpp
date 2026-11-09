#pragma once

#include <hermes/hermes.h>
#include <jsi/jsi.h>
#include <memory>
#include <atomic>
#include <cstdint>
#include <map>
#include <string>
#include <vector>

namespace margelo::nitro::markdown {

class MarkdownProcessingRuntime final {
public:
  MarkdownProcessingRuntime();
  std::vector<std::string> process(const std::string& markdown, bool streaming,
                                   const std::shared_ptr<std::atomic<uint64_t>>& revision);

private:
  std::unique_ptr<facebook::hermes::HermesRuntime> _runtime;
  facebook::jsi::Function _createProcessor;
  using Owner = std::weak_ptr<std::atomic<uint64_t>>;
  std::map<Owner, facebook::jsi::Function, std::owner_less<Owner>> _processors;
};

} // namespace margelo::nitro::markdown
