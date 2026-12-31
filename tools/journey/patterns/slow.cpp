// The first idea most people have for each problem: correct, but with far more work than needed.
#include <algorithm>
#include <cstddef>
#include <set>
#include <utility>
#include <vector>

namespace SlowWay {

auto maxSubarraySum(const std::vector<int>& arr, int k) -> int {
    const int count   = static_cast<int>(arr.size());
    int       max_sum = 0;
    for (int start = 0; start + k <= count; ++start) {
        int window_sum = 0;
        for (int i = start; i < start + k; ++i) {
            window_sum += arr[i];
        }
        max_sum = start == 0 ? window_sum : std::max(max_sum, window_sum);
    }
    return max_sum;
}

auto longestSubarraySumLimit(const std::vector<int>& arr, int target) -> int {
    const int count   = static_cast<int>(arr.size());
    int       max_len = 0;
    for (int start = 0; start < count; ++start) {
        int current_sum = 0;
        for (int end = start; end < count; ++end) {
            current_sum += arr[end];
            if (current_sum > target)
                break;
            max_len = std::max(max_len, end - start + 1);
        }
    }
    return max_len;
}

auto pairWithTargetSum(const std::vector<int>& arr, int target) -> bool {
    const int count = static_cast<int>(arr.size());
    for (int first = 0; first < count; ++first) {
        for (int second = first + 1; second < count; ++second) {
            if (arr[first] + arr[second] == target)
                return true;
        }
    }
    return false;
}

auto searchRotated(const std::vector<int>& arr, int target) -> int {
    const int count = static_cast<int>(arr.size());
    for (int i = 0; i < count; ++i) {
        if (arr[i] == target)
            return i;
    }
    return -1;
}

using Grid  = std::vector<std::vector<char>>;
using Cells = std::set<std::pair<int, int>>;

void walkIsland(const Grid& grid, int r, int c, Cells& seen) {
    if (r < 0 || c < 0 || r >= static_cast<int>(grid.size()) ||
        c >= static_cast<int>(grid[0].size()) || grid[r][c] != '1' || seen.contains({r, c})) {
        return;
    }
    seen.insert({r, c});
    walkIsland(grid, r + 1, c, seen);
    walkIsland(grid, r - 1, c, seen);
    walkIsland(grid, r, c + 1, seen);
    walkIsland(grid, r, c - 1, seen);
}

auto numIslands(const Grid& grid) -> int {
    int count = 0;
    for (int r = 0; r < static_cast<int>(grid.size()); ++r) {
        for (int c = 0; c < static_cast<int>(grid[0].size()); ++c) {
            if (grid[r][c] != '1')
                continue;
            Cells seen;  // Starts empty, so the same island is walked again and again.
            walkIsland(grid, r, c, seen);
            if (*seen.begin() == std::pair{r, c})
                count++;
        }
    }
    return count;
}

auto bestFrom(
    const std::vector<int>& profits, const std::vector<int>& weights, std::size_t item, int room
) -> int {
    if (item == profits.size())
        return 0;
    int best = bestFrom(profits, weights, item + 1, room);
    if (weights[item] <= room) {
        best = std::max(
            best, profits[item] + bestFrom(profits, weights, item + 1, room - weights[item])
        );
    }
    return best;
}

}  // namespace SlowWay
