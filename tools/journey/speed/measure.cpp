/// Measures how long this computer waits for data: near or far, in order or not,
/// and what a wrongly guessed `if` costs. Writes the numbers as JSON.
#define NOMINMAX
#define WIN32_LEAN_AND_MEAN
#include <windows.h>

#include <algorithm>
#include <chrono>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <numeric>
#include <print>
#include <random>
#include <string>
#include <vector>

namespace {

constexpr std::size_t LINE_BYTES{64};
constexpr std::size_t KIBI{1024};
constexpr std::size_t SMALLEST_BYTES{4 * KIBI};
constexpr std::size_t LARGEST_BYTES{256 * KIBI * KIBI};
constexpr std::size_t CHASE_STEPS{4'000'000};
constexpr std::size_t GRID_SIDE{5000};
constexpr std::size_t ITEM_COUNT{1'000'000};
constexpr int ITEM_LIMIT{128};
constexpr int ITEM_RANGE{256};
constexpr int REPEATS{7};
constexpr std::uint32_t SEED{2026};

// Without this the compiler may drop work whose result nobody looks at.
template <typename Value>
auto keep(const Value& value) -> void {
    asm volatile("" : : "r,m"(value) : "memory");
}

/// Best time of several runs, because everything else on the computer only makes it slower.
[[nodiscard]] auto best_ns(std::size_t count, const std::function<void()>& work) -> double {
    using Clock = std::chrono::steady_clock;
    double best{1e300};
    for (int run{0}; run < REPEATS; ++run) {
        const auto start{Clock::now()};
        work();
        const std::chrono::duration<double, std::nano> spent{Clock::now() - start};
        best = std::min(best, spent.count() / static_cast<double>(count));
    }
    return best;
}

struct alignas(LINE_BYTES) Stop {
    std::size_t next{};
};

/// Each place holds the number of the next one, so no load can start before the last ended.
[[nodiscard]] auto chase_ns(std::size_t bytes) -> double {
    std::vector<Stop> stops(bytes / sizeof(Stop));
    std::vector<std::size_t> order(stops.size());
    std::iota(order.begin(), order.end(), std::size_t{0});
    std::mt19937 random{SEED};
    std::shuffle(order.begin(), order.end(), random);
    for (std::size_t idx{0}; idx < order.size(); ++idx) {
        stops[order[idx]].next = order[(idx + 1) % order.size()];
    }
    return best_ns(CHASE_STEPS, [&] {
        // Both stay in registers, so the loop waits for nothing but the chain itself.
        const Stop* const first{stops.data()};
        std::size_t spot{0};
        for (std::size_t step{0}; step < CHASE_STEPS; ++step) {
            spot = first[spot].next;
        }
        keep(spot);
    });
}

struct GridTimes {
    double rows{};
    double columns{};
    double random{};
};

[[nodiscard]] auto grid_times() -> GridTimes {
    constexpr std::size_t TOTAL{GRID_SIDE * GRID_SIDE};
    std::vector<std::int32_t> grid(TOTAL, 1);
    const auto walk{[&](std::size_t outer_step, std::size_t inner_step) {
        return best_ns(TOTAL, [&, outer_step, inner_step] {
            std::int64_t sum{0};
            for (std::size_t outer{0}; outer < GRID_SIDE; ++outer) {
                for (std::size_t inner{0}; inner < GRID_SIDE; ++inner) {
                    sum += grid[outer * outer_step + inner * inner_step];
                }
            }
            keep(sum);
        });
    }};
    GridTimes times{};
    times.rows = walk(GRID_SIDE, 1);
    times.columns = walk(1, GRID_SIDE);
    times.random = best_ns(TOTAL, [&] {
        constexpr std::uint32_t FACTOR{1'664'525};
        constexpr std::uint32_t PLUS{1'013'904'223};
        constexpr unsigned HALF_BITS{32};
        std::uint32_t state{SEED};
        std::int64_t sum{0};
        for (std::size_t step{0}; step < TOTAL; ++step) {
            state = state * FACTOR + PLUS;
            sum += grid[(std::uint64_t{state} * TOTAL) >> HALF_BITS];
        }
        keep(sum);
    });
    return times;
}

[[nodiscard]] auto count_large_ns(const std::vector<std::int32_t>& items) -> double {
    return best_ns(items.size(), [&] {
        std::int64_t sum{0};
        for (const std::int32_t item : items) {
            if (item >= ITEM_LIMIT) {
                // The barrier keeps this a real jump instead of a branch-free trick.
                keep(item);
                sum += item;
            }
        }
        keep(sum);
    });
}

struct Caches {
    std::size_t first{};
    std::size_t second{};
    std::size_t third{};
};

[[nodiscard]] auto find_caches() -> Caches {
    DWORD bytes{0};
    GetLogicalProcessorInformation(nullptr, &bytes);
    std::vector<SYSTEM_LOGICAL_PROCESSOR_INFORMATION> list(
        bytes / sizeof(SYSTEM_LOGICAL_PROCESSOR_INFORMATION)
    );
    Caches caches{};
    if (list.empty() || GetLogicalProcessorInformation(list.data(), &bytes) == 0) {
        return caches;
    }
    for (const auto& item : list) {
        if (item.Relationship != RelationCache || item.Cache.Type == CacheInstruction) {
            continue;
        }
        std::size_t& slot{
            item.Cache.Level == 1   ? caches.first
            : item.Cache.Level == 2 ? caches.second
                                    : caches.third
        };
        slot = std::max(slot, std::size_t{item.Cache.Size});
    }
    return caches;
}

}  // namespace

auto main() -> int {
    const Caches caches{find_caches()};
    std::string ladder{};
    for (std::size_t bytes{SMALLEST_BYTES}; bytes <= LARGEST_BYTES; bytes *= 2) {
        for (const std::size_t size : {bytes, bytes + bytes / 2}) {
            if (size <= LARGEST_BYTES) {
                ladder += std::format("{}[{},{:.2f}]", ladder.empty() ? "" : ",", size, chase_ns(size));
            }
        }
    }
    const GridTimes grid{grid_times()};
    std::vector<std::int32_t> items(ITEM_COUNT);
    std::mt19937 random{SEED};
    std::uniform_int_distribution<std::int32_t> any{0, ITEM_RANGE - 1};
    std::ranges::generate(items, [&] { return any(random); });
    const double shuffled{count_large_ns(items)};
    std::ranges::sort(items);
    const double sorted{count_large_ns(items)};
    std::println(
        "{{\"caches\":[{},{},{}],\"ladder\":[{}],\"grid\":{{\"rows\":{:.3f},\"columns\":{:.3f},"
        "\"random\":{:.3f}}},\"branch\":{{\"sorted\":{:.3f},\"shuffled\":{:.3f}}}}}",
        caches.first, caches.second, caches.third, ladder, grid.rows, grid.columns, grid.random,
        sorted, shuffled
    );
    return 0;
}
