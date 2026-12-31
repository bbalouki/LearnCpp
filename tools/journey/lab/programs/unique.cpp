#include <memory>
#include <utility>

// The heap object has one owner at a time.
auto main() -> int {
    std::unique_ptr<int> first{std::make_unique<int>(42)};
    std::unique_ptr<int> second{std::move(first)};
    int seen{*second};
    second.reset();
    return seen;
}
