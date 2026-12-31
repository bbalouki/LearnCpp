// The first idea most people have for each problem: correct, but with far more work than needed.
#include <algorithm>
#include <cstddef>
#include <print>
#include <set>
#include <string>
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
            if (*seen.begin() == std::pair {r, c})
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

auto nextGreaterElement(const std::vector<int>& arr) -> std::vector<int> {
    const int        count = static_cast<int>(arr.size());
    std::vector<int> result(arr.size(), -1);
    for (int i = 0; i < count; ++i) {
        for (int other = i + 1; other < count; ++other) {
            if (arr[other] > arr[i]) {
                result[i] = arr[other];
                break;
            }
        }
    }
    return result;
}

auto findSingleNumber(const std::vector<int>& arr) -> int {
    const int count = static_cast<int>(arr.size());
    for (int i = 0; i < count; ++i) {
        bool has_twin = false;
        for (int other = 0; other < count && !has_twin; ++other) {
            has_twin = other != i && arr[other] == arr[i];
        }
        if (!has_twin)
            return arr[i];
    }
    return 0;
}

void cyclicSort(std::vector<int>& nums) {
    const int count = static_cast<int>(nums.size());
    for (int seat = 0; seat < count; ++seat) {
        for (int other = 0; other < count; ++other) {
            if (nums[other] == seat + 1) {
                std::swap(nums[seat], nums[other]);
                break;
            }
        }
    }
}

auto bitwiseComplement(int num) -> int {
    if (num == 0)
        return 1;
    int result = 0;
    for (int value = 1; num > 0; value *= 2) {
        if (num % 2 == 0)
            result += value;
        num /= 2;
    }
    return result;
}

struct ListNode {
    int       val {0};
    ListNode* next {nullptr};
};

auto hasCycle(const ListNode* head) -> bool {
    std::vector<const ListNode*> seen;
    for (const ListNode* page = head; page != nullptr; page = page->next) {
        for (const ListNode* known : seen) {
            if (known == page)
                return true;
        }
        seen.push_back(page);
    }
    return false;
}

auto topologicalSort(int vertices, const std::vector<std::pair<int, int>>& edges)
    -> std::vector<int> {
    std::vector<int>  order;
    std::vector<bool> done(vertices, false);
    bool              moved = true;
    while (moved) {
        moved = false;
        for (int task = 0; task < vertices; ++task) {
            if (done[task])
                continue;
            bool ready = true;
            for (const auto& [before, after] : edges) {
                if (after == task && !done[before]) {
                    ready = false;
                    break;
                }
            }
            if (ready) {
                done[task] = true;
                order.push_back(task);
                moved = true;
            }
        }
    }
    if (static_cast<int>(order.size()) != vertices)
        return {};
    return order;
}

struct TreeNode {
    int       val {0};
    TreeNode* left {nullptr};
    TreeNode* right {nullptr};
};

auto printLevel(const TreeNode* node, int depth) -> bool {
    if (!node)
        return false;
    if (depth == 0) {
        std::print("{} ", node->val);
        return true;
    }
    const bool left  = printLevel(node->left, depth - 1);
    const bool right = printLevel(node->right, depth - 1);
    return left || right;
}

void treeBFS(const TreeNode* root) {
    for (int depth = 0; printLevel(root, depth); ++depth) {
        std::println("");
    }
}

auto nextLarger(const TreeNode* node, const TreeNode* last, const TreeNode* best)
    -> const TreeNode* {
    if (!node)
        return best;
    const bool is_larger = !last || node->val > last->val;
    if (is_larger && (!best || node->val < best->val))
        best = node;
    best = nextLarger(node->left, last, best);
    return nextLarger(node->right, last, best);
}

void treeDFS(const TreeNode* root) {
    const TreeNode* last = nullptr;
    while (const TreeNode* node = nextLarger(root, last, nullptr)) {
        std::print("{} ", node->val);
        last = node;
    }
}

auto findSubsets(const std::vector<int>& nums) -> std::vector<std::vector<int>> {
    std::vector<std::vector<int>> found {std::vector<int> {}};
    for (std::size_t i = 0; i < found.size(); ++i) {
        for (int num : nums) {
            std::vector<int> idea = found[i];
            if (std::ranges::contains(idea, num))
                continue;
            idea.push_back(num);
            std::ranges::sort(idea);
            if (!std::ranges::contains(found, idea))
                found.push_back(idea);
        }
    }
    return found;
}

auto getPermutations(const std::vector<int>& nums) -> std::vector<std::vector<int>> {
    const int                     count = static_cast<int>(nums.size());
    std::vector<std::vector<int>> result;
    std::vector<int>              pick(nums.size(), 0);
    while (true) {
        std::vector<int> route;
        std::set<int>    different;
        for (int choice : pick) {
            route.push_back(nums[choice]);
            different.insert(choice);
        }
        if (different.size() == nums.size())
            result.push_back(route);
        int place = count - 1;
        while (place >= 0 && ++pick[place] == count) {
            pick[place] = 0;
            --place;
        }
        if (place < 0)
            return result;
    }
}

auto fibonacci(int n) -> int {
    if (n <= 1)
        return n;
    return fibonacci(n - 1) + fibonacci(n - 2);
}

class MedianFinder {
    std::vector<int> m_sorted;

   public:
    void addNum(int num) {
        m_sorted.push_back(num);
        for (std::size_t i = m_sorted.size() - 1; i > 0 && m_sorted[i - 1] > m_sorted[i]; --i) {
            std::swap(m_sorted[i - 1], m_sorted[i]);
        }
    }
    auto findMedian() const -> double {
        if (m_sorted.empty())
            return 0.0;
        const std::size_t half = m_sorted.size() / 2;
        if (m_sorted.size() % 2 == 1)
            return m_sorted[half];
        return (m_sorted[half - 1] + m_sorted[half]) / 2.0;
    }
};

auto mergeKLists(const std::vector<std::vector<int>>& lists) -> std::vector<int> {
    std::vector<int> pile;
    for (const auto& list : lists) {
        pile.insert(pile.end(), list.begin(), list.end());
    }
    std::vector<int> result;
    while (!pile.empty()) {
        std::size_t first = 0;
        for (std::size_t i = 1; i < pile.size(); ++i) {
            if (pile[i] < pile[first])
                first = i;
        }
        result.push_back(pile[first]);
        pile.erase(pile.begin() + static_cast<std::ptrdiff_t>(first));
    }
    return result;
}

struct Interval {
    int start {0};
    int end {0};
};

auto mergeIntervals(std::vector<Interval> spans) -> std::vector<Interval> {
    for (std::size_t i = 0; i < spans.size(); ++i) {
        for (std::size_t other = i + 1; other < spans.size(); ++other) {
            if (spans[i].start <= spans[other].end && spans[other].start <= spans[i].end) {
                spans[i].start = std::min(spans[i].start, spans[other].start);
                spans[i].end   = std::max(spans[i].end, spans[other].end);
                spans.erase(spans.begin() + static_cast<std::ptrdiff_t>(other));
                i = other = 0;  // The longer span may touch an earlier one, so begin again.
            }
        }
    }
    return spans;
}

auto startsWith(const std::vector<std::string>& words, const std::string& prefix) -> bool {
    for (const auto& word : words) {
        std::size_t same = 0;
        while (same < prefix.size() && same < word.size() && word[same] == prefix[same]) {
            ++same;
        }
        if (same == prefix.size())
            return true;
    }
    return false;
}

}  // namespace SlowWay
