set -e
(command -v g++ || command -v clang++) && (g++ --version || clang++ --version) | head -1