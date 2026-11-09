#pragma once

#include <ReactNitroMarkdown/HybridMarkdownProcessorSpec.hpp>
#include <atomic>
#include <cstdint>
#include <memory>
#include <vector>

namespace margelo::nitro::markdown {

class HybridMarkdownProcessor final : public HybridMarkdownProcessorSpec {
public:
  HybridMarkdownProcessor();
  ~HybridMarkdownProcessor() override;

  Promise<std::optional<std::vector<std::string>>> process(const std::string& markdown, bool streaming) override;
  void cancel() override;

private:
  std::shared_ptr<std::atomic<uint64_t>> _revision;
};

} // namespace margelo::nitro::markdown
