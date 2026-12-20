#include <string>
#include <stdexcept>
#include <algorithm>
#include <cctype>
#include <cstring>
#include <arpa/inet.h>
#include <netinet/in.h>
#include <iostream>
#include <fstream>

namespace t {
struct WebSocketConnection { static void validateUrl(const std::string&); };
#include "extracted.inc"
}

int main(int argc, char** argv) {
  std::ifstream f(argv[1]);
  std::string line;
  while (std::getline(f, line)) {
    if (line.empty()) continue;
    try {
      t::WebSocketConnection::validateUrl(line);
      std::cout << "ACCEPT\t" << line << "\n";
    } catch (const std::exception& e) {
      std::cout << "REJECT\t" << line << "\t" << e.what() << "\n";
    }
  }
  return 0;
}
