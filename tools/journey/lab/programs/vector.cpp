#include <vector>

// Watch the vector move house when it runs out of room.
auto main() -> int {
    std::vector<int> prices{};
    for (int price{10}; price <= 50; price += 10) {
        prices.push_back(price);
    }
    return prices[4];
}
