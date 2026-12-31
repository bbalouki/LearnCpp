/**
 * @file patterns.cpp
 * @brief Implementation and documentation of 21 essential coding and algorithm patterns.
 *
 * This file structures the coding patterns into logical namespaces:
 * - Pointer Techniques
 * - Sliding Window
 * - Data Structures
 * - Sorting & Merging
 * - Graph & Tree Traversal
 * - Search & Combinatorial
 * - Bitwise XOR
 * - Dynamic Programming
 */

#include <algorithm>
#include <memory>
#include <numeric>
#include <print>
#include <queue>
#include <stack>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

// ============================================================================
// LEVEL 1: CODING PATTERNS
// ============================================================================

namespace PointerTechniques {

/**
 * @brief Pattern 1: Two Pointers
 *
 * @b What: An algorithmic paradigm using two indices (pointers) to traverse a
 * data structure simultaneously, typically from opposite ends or starting at
 * the same point and moving at different rates under specific conditions.
 *
 * @b Why: It avoids nested loops, reducing time complexity from O(N^2) to O(N)
 * while keeping auxiliary space complexity at O(1).
 *
 * @b How: On a sorted array, place one pointer at the start (0) and another at the
 * end (N-1). Calculate the property (like current sum), and adjust pointers inwards
 * (left++ or right--) until they meet or find the target.
 *
 * @param arr A sorted list of integers.
 * @param target The target sum.
 * @return true if a pair equals the target, false otherwise.
 */
bool pairWithTargetSum(const std::vector<int>& arr, int target) {
    int left  = 0;
    int right = static_cast<int>(arr.size()) - 1;
    while (left < right) {
        int current_sum = arr[left] + arr[right];
        if (current_sum == target)
            return true;
        if (current_sum < target) {
            left++;
        } else {
            right--;
        }
    }
    return false;
}

/**
 * @brief Pattern 2: Fast & Slow Pointers (Tortoise and Hare)
 *
 * @b What: A pointer technique where two pointers traverse a sequential structure
 * (like a linked list) at different speeds (usually one pointer moves twice as fast).
 *
 * @b Why: Primarily used for detecting cycles in linked lists or cyclic graphs,
 * and for finding structural properties (like the midpoint) in O(N) time and O(1) space.
 *
 * @b How: Initialize both "slow" and "fast" pointers at the starting node. In each step,
 * move "slow" by 1 node and "fast" by 2 nodes. If they ever point to the same node,
 * a cycle exists.
 */
struct ListNode {
    int       val;
    ListNode* next;
    ListNode(int x) : val(x), next(nullptr) {}
};

bool hasCycle(ListNode* head) {
    ListNode* slow = head;
    ListNode* fast = head;
    while (fast != nullptr && fast->next != nullptr) {
        slow = slow->next;
        fast = fast->next->next;
        if (slow == fast) {
            return true;
        }
    }
    return false;
}
}  // namespace PointerTechniques

namespace SlidingWindow {

/**
 * @brief Pattern 3: Contiguous Subarrays (Fixed Sliding Window)
 *
 * @b What: A method where we maintain a contiguous sub-segment (window) of a fixed
 * size K across a sequence to compute a running property (such as sum or average).
 *
 * @b Why: Instead of recalculating the entire subsegment from scratch for every index
 * (O(N*K)), we update the window state in O(1), bringing total time complexity to O(N).
 *
 * @b How: Compute the sum of the first K elements. To transition to the next window,
 * add the element entering the window from the right and subtract the element leaving
 * the window from the left.
 *
 * @param arr The source sequence.
 * @param k The size of the window.
 * @return The maximum sum of any contiguous subarray of size k.
 */
int maxSubarraySum(const std::vector<int>& arr, int k) {
    if (arr.size() < static_cast<size_t>(k) || k <= 0)
        return 0;
    int window_sum = 0;
    for (int i = 0; i < k; ++i) {
        window_sum += arr[i];
    }
    int max_sum = window_sum;
    for (size_t i = k; i < arr.size(); ++i) {
        window_sum += arr[i] - arr[i - k];
        max_sum = std::max(max_sum, window_sum);
    }
    return max_sum;
}

/**
 * @brief Pattern 4: Variable Sized Window (Dynamic Sliding Window)
 *
 * @b What: A method where the window size expands or shrinks dynamically depending
 * on whether a target constraint (e.g., maximum sum, unique characters) is met.
 *
 * @b Why: Used for finding global optimums (shortest, longest) of contiguous segments
 * that satisfy a constraint in linear time O(N) with O(1) space.
 *
 * @b How: Maintain a "start" and an "end" index. Increment "end" to expand the window
 * and update state. When constraints are violated, increment "start" to contract the
 * window until the state is valid again.
 *
 * @param arr Positive integer array.
 * @param target Maximum allowed window sum.
 * @return Length of the longest subarray with sum less than or equal to target.
 */
int longestSubarraySumLimit(const std::vector<int>& arr, int target) {
    int start       = 0;
    int max_len     = 0;
    int current_sum = 0;
    for (int end = 0; end < static_cast<int>(arr.size()); ++end) {
        current_sum += arr[end];
        while (current_sum > target && start <= end) {
            current_sum -= arr[start];
            start++;
        }
        max_len = std::max(max_len, end - start + 1);
    }
    return max_len;
}
}  // namespace SlidingWindow

namespace DataStructures {

/**
 * @brief Pattern 5: Two Heaps
 *
 * @b What: A pattern using a Max-Heap to track the smaller half of a dataset
 * and a Min-Heap to track the larger half.
 *
 * @b Why: Allows constant-time O(1) access to median or middle values from a
 * dynamic, continuously changing stream of data, with updates in O(log N).
 *
 * @b How: Insert new elements into the Max-Heap or Min-Heap based on value comparison,
 * and then balance the sizes so they differ by at most one element.
 */
class MedianFinder {
    std::priority_queue<int>                                      max_heap;  // Lower half
    std::priority_queue<int, std::vector<int>, std::greater<int>> min_heap;  // Upper half
   public:
    void addNum(int num) {
        if (max_heap.empty() || num <= max_heap.top()) {
            max_heap.push(num);
        } else {
            min_heap.push(num);
        }
        // Balance heaps
        if (max_heap.size() > min_heap.size() + 1) {
            min_heap.push(max_heap.top());
            max_heap.pop();
        } else if (min_heap.size() > max_heap.size()) {
            max_heap.push(min_heap.top());
            min_heap.pop();
        }
    }
    double findMedian() const {
        if (max_heap.size() == min_heap.size()) {
            if (max_heap.empty())
                return 0.0;
            return (max_heap.top() + min_heap.top()) / 2.0;
        }
        return max_heap.top();
    }
};

/**
 * @brief Pattern 6: Trie (Prefix Tree)
 *
 * @b What: An ordered tree data structure where keys are typically strings and
 * nodes store path steps representing characters.
 *
 * @b Why: Provides prefix searches and key lookups in O(L) time (where L is key
 * length), outperforming hash maps on large prefix lookup domains.
 *
 * @b How: Create nodes containing character-to-child links and an "is_end" flag.
 * Step through letters of a word, creating nodes if missing, and mark the end flag.
 */
class Trie {
    struct TrieNode {
        std::unordered_map<char, std::unique_ptr<TrieNode>> children;
        bool                                                is_end = false;
    };
    std::unique_ptr<TrieNode> root;

   public:
    Trie() : root(std::make_unique<TrieNode>()) {}
    void insert(const std::string& word) {
        TrieNode* curr = root.get();
        for (char ch : word) {
            if (!curr->children.contains(ch)) {
                curr->children[ch] = std::make_unique<TrieNode>();
            }
            curr = curr->children[ch].get();
        }
        curr->is_end = true;
    }
    bool startsWith(const std::string& prefix) const {
        TrieNode* curr = root.get();
        for (char ch : prefix) {
            if (!curr->children.contains(ch))
                return false;
            curr = curr->children.at(ch).get();
        }
        return true;
    }
};

/**
 * @brief Pattern 7: Monotonic Stack
 *
 * @b What: A stack structure that maintains elements in a strict sorted order
 * (either strictly increasing or decreasing).
 *
 * @b Why: Used for solving "Next Greater Element" or boundary tracking problems
 * in linear O(N) time, as elements are pushed and popped at most once.
 *
 * @b How: Before pushing a value, pop all elements from the stack that violate the
 * sorting invariant (e.g., pop elements smaller than the incoming value).
 */
std::vector<int> nextGreaterElement(const std::vector<int>& arr) {
    std::vector<int> result(arr.size(), -1);
    std::stack<int>  s;  // Indices
    for (int i = 0; i < static_cast<int>(arr.size()); ++i) {
        while (!s.empty() && arr[s.top()] < arr[i]) {
            result[s.top()] = arr[i];
            s.pop();
        }
        s.push(i);
    }
    return result;
}
}  // namespace DataStructures

namespace SortingMerging {

struct Interval {
    int start;
    int end;
};

/**
 * @brief Pattern 8: Merge Intervals
 *
 * @b What: A sorting-based approach to combine overlapping coordinate segments.
 *
 * @b Why: Crucial for processing temporal coordinates, scheduling blocks,
 * and spatial queries to combine intersecting boundaries efficiently in O(N log N) time.
 *
 * @b How: Sort intervals by their start positions. Step through them: if the
 * current interval overlaps with the previous one, update the previous's end.
 * Otherwise, append the current interval to the list.
 */
std::vector<Interval> mergeIntervals(std::vector<Interval>& intervals) {
    if (intervals.empty())
        return {};
    std::sort(intervals.begin(), intervals.end(), [](const Interval& a, const Interval& b) {
        return a.start < b.start;
    });
    std::vector<Interval> merged;
    merged.push_back(intervals[0]);
    for (size_t i = 1; i < intervals.size(); ++i) {
        Interval& last = merged.back();
        if (intervals[i].start <= last.end) {
            last.end = std::max(last.end, intervals[i].end);
        } else {
            merged.push_back(intervals[i]);
        }
    }
    return merged;
}

/**
 * @brief Pattern 9: Cyclic Sort
 *
 * @b What: An in-place array-sorting technique applied when the inputs are
 * known to lie within a strict sequential range (e.g., 1 to N).
 *
 * @b Why: Achieves O(N) sorting time using O(1) space, since elements can be swapped
 * directly into their correct index destinations.
 *
 * @b How: Iterate the array. For each element, check if its value matches its index
 * criteria (value - 1). If not, swap it to its correct position. Keep sorting the swapped
 * element at the current index until it is correct, then increment the iterator.
 */
void cyclicSort(std::vector<int>& nums) {
    int i = 0;
    while (i < static_cast<int>(nums.size())) {
        int correct_idx = nums[i] - 1;
        if (nums[i] > 0 && nums[i] <= static_cast<int>(nums.size()) &&
            nums[i] != nums[correct_idx]) {
            std::swap(nums[i], nums[correct_idx]);
        } else {
            i++;
        }
    }
}

/**
 * @brief Pattern 10: K-way Merge
 *
 * @b What: An algorithm to combine K pre-sorted input lists or streams into
 * a single, sorted final list.
 *
 * @b Why: Solves multi-stream processing and external database sort routines
 * efficiently in O(N log K) time, using minimal memory overhead.
 *
 * @b How: Insert the first element of each of the K arrays into a Min-Heap. Pop the
 * smallest node, append it to the result, and insert the next sequential node from the
 * same array into the heap. Repeat until the heap is empty.
 */
struct QueueNode {
    int    value;
    size_t list_idx;
    size_t elem_idx;
    bool   operator>(const QueueNode& other) const { return value > other.value; }
};

std::vector<int> mergeKLists(const std::vector<std::vector<int>>& lists) {
    std::priority_queue<QueueNode, std::vector<QueueNode>, std::greater<QueueNode>> min_heap;
    for (size_t i = 0; i < lists.size(); ++i) {
        if (!lists[i].empty()) {
            min_heap.push({lists[i][0], i, 0});
        }
    }
    std::vector<int> result;
    while (!min_heap.empty()) {
        auto [val, list_idx, elem_idx] = min_heap.top();
        min_heap.pop();
        result.push_back(val);
        if (elem_idx + 1 < lists[list_idx].size()) {
            min_heap.push({lists[list_idx][elem_idx + 1], list_idx, elem_idx + 1});
        }
    }
    return result;
}
}  // namespace SortingMerging

// ============================================================================
// LEVEL 1: ALGORITHM FUNDAMENTALS
// ============================================================================

namespace GraphTreeTraversal {

/**
 * @brief Pattern 11: Island (Matrix Traversal)
 *
 * @b What: A technique using recursive or iterative traversal (DFS/BFS) over a 2D grid
 * to identify boundaries of distinct connected component shapes (islands).
 *
 * @b Why: Necessary for multi-dimensional spatial calculations and topological structure
 * evaluation in O(Row * Col) time.
 *
 * @b How: Iterate cell-by-cell. If an unvisited "land" cell ('1') is found, run a DFS
 * to traverse and mark/sink all adjacent land cells vertically and horizontally.
 */
void dfsIsland(std::vector<std::vector<char>>& grid, int r, int c) {
    if (r < 0 || c < 0 || r >= static_cast<int>(grid.size()) ||
        c >= static_cast<int>(grid[0].size()) || grid[r][c] != '1') {
        return;
    }
    grid[r][c] = '0';  // Sink cell (mark as visited)
    dfsIsland(grid, r + 1, c);
    dfsIsland(grid, r - 1, c);
    dfsIsland(grid, r, c + 1);
    dfsIsland(grid, r, c - 1);
}

int numIslands(std::vector<std::vector<char>>& grid) {
    int count = 0;
    for (int r = 0; r < static_cast<int>(grid.size()); ++r) {
        for (int c = 0; c < static_cast<int>(grid[0].size()); ++c) {
            if (grid[r][c] == '1') {
                count++;
                dfsIsland(grid, r, c);
            }
        }
    }
    return count;
}

struct TreeNode {
    int       val;
    TreeNode* left;
    TreeNode* right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
};

/**
 * @brief Pattern 12: Tree BFS (Breadth-First Search / Level-Order Traversal)
 *
 * @b What: A traversal technique that visits tree nodes level by level, starting
 * from the root and exploring left-to-right.
 *
 * @b Why: Used to find structural metrics like shortest path distance, minimum tree depth,
 * or level averages.
 *
 * @b How: Maintain a queue. Enqueue the root. Loop while the queue is not empty: calculate
 * current queue size, pop that exact count of nodes, record their values, and enqueue
 * their children.
 */
void treeBFS(TreeNode* root) {
    if (!root)
        return;
    std::queue<TreeNode*> q;
    q.push(root);
    while (!q.empty()) {
        size_t size = q.size();
        for (size_t i = 0; i < size; ++i) {
            TreeNode* curr = q.front();
            q.pop();
            std::print("{} ", curr->val);
            if (curr->left)
                q.push(curr->left);
            if (curr->right)
                q.push(curr->right);
        }
        std::println("");
    }
}

/**
 * @brief Pattern 13: Tree DFS (Depth-First Search)
 *
 * @b What: A traversal technique that explores nodes down a single path branch
 * as deep as possible before backtracking (Pre-order, In-order, Post-order).
 *
 * @b Why: Well-suited for subtree evaluations, mathematical calculations, and copying
 * structural components recursively.
 *
 * @b How: Implement recursively: process base cases (null node), recursively visit
 * the left subtree, and then recursively visit the right subtree.
 */
void treeDFS(TreeNode* root) {
    if (!root)
        return;
    treeDFS(root->left);
    std::print("{} ", root->val);  // In-order representation
    treeDFS(root->right);
}

/**
 * @brief Pattern 14: Topological Sort
 *
 * @b What: A linear ordering of vertices in a Directed Acyclic Graph (DAG) such that
 * for every directed edge U -> V, vertex U appears before V.
 *
 * @b Why: Solves dependencies, task scheduling, compilation ordering, and graph cycle
 * detection problems in O(V + E) complexity.
 *
 * @b How: Kahn's Algorithm: Compute in-degree counts for all vertices. Enqueue all
 * vertices with an in-degree of 0. Repeatedly pop elements, add them to the topological
 * order, and decrement the in-degree of neighbors, enqueuing them when they hit 0.
 */
std::vector<int> topologicalSort(int vertices, const std::vector<std::pair<int, int>>& edges) {
    std::vector<int>                          in_degree(vertices, 0);
    std::unordered_map<int, std::vector<int>> adj;
    for (const auto& edge : edges) {
        adj[edge.first].push_back(edge.second);
        in_degree[edge.second]++;
    }
    std::queue<int> q;
    for (int i = 0; i < vertices; ++i) {
        if (in_degree[i] == 0)
            q.push(i);
    }
    std::vector<int> order;
    while (!q.empty()) {
        int u = q.front();
        q.pop();
        order.push_back(u);
        for (int v : adj[u]) {
            in_degree[v]--;
            if (in_degree[v] == 0)
                q.push(v);
        }
    }
    if (static_cast<int>(order.size()) != vertices)
        return {};  // Cycle detected
    return order;
}
}  // namespace GraphTreeTraversal

namespace SearchCombinatorial {

/**
 * @brief Pattern 15: Subsets
 *
 * @b What: An iterative or backtracking search paradigm designed to generate the
 * entire power set of a collection of elements.
 *
 * @b Why: Used to evaluate and select from combinations, settings, or variations in O(2^N) time.
 *
 * @b How: Begin with a baseline containing an empty set `[[]]`. For each successive
 * number, iterate through all currently accumulated subsets, copy them, insert the new
 * element, and save them back to the subset collection.
 */
std::vector<std::vector<int>> findSubsets(const std::vector<int>& nums) {
    std::vector<std::vector<int>> subsets = {{}};
    for (int num : nums) {
        size_t n = subsets.size();
        for (size_t i = 0; i < n; ++i) {
            std::vector<int> current_subset = subsets[i];
            current_subset.push_back(num);
            subsets.push_back(current_subset);
        }
    }
    return subsets;
}

/**
 * @brief Pattern 16: Modified Binary Search
 *
 * @b What: An adaptation of standard binary search tailored to locate components in
 * non-standard sorted environments (e.g., rotated arrays, mountain sequences).
 *
 * @b Why: Retains logarithmic O(log N) runtime efficiency by identifying localized monotonic
 * properties.
 *
 * @b How: Calculate `mid`. Determine if the left half or right half is sorted. Based on the target
 * range, narrow down search intervals by re-positioning `left` or `right` boundaries accordingly.
 */
int searchRotated(const std::vector<int>& arr, int target) {
    int left  = 0;
    int right = static_cast<int>(arr.size()) - 1;
    while (left <= right) {
        int mid = left + (right - left) / 2;
        if (arr[mid] == target)
            return mid;
        if (arr[left] <= arr[mid]) {  // Left part is sorted
            if (target >= arr[left] && target < arr[mid]) {
                right = mid - 1;
            } else {
                left = mid + 1;
            }
        } else {  // Right part is sorted
            if (target > arr[mid] && target <= arr[right]) {
                left = mid + 1;
            } else {
                right = mid - 1;
            }
        }
    }
    return -1;
}

/**
 * @brief Pattern 17: Backtracking
 *
 * @b What: A programmatic exploration scheme that builds candidate solutions
 * incrementally, abandoning ("backtracking" from) paths as soon as they fail validation.
 *
 * @b Why: Optimizes search bounds for complex combinatorial searches (e.g., Sudoku,
 * N-Queens) by pruning invalid paths early.
 *
 * @b How: Recursively evaluate options. If the state matches a success criterion, record it.
 * Otherwise, try a option, recursively evaluate, and then undo (backtrack) the option before
 * trying the next candidate.
 */
void permuteHelper(std::vector<int>& nums, int start, std::vector<std::vector<int>>& result) {
    if (start == static_cast<int>(nums.size())) {
        result.push_back(nums);
        return;
    }
    for (int i = start; i < static_cast<int>(nums.size()); ++i) {
        std::swap(nums[start], nums[i]);
        permuteHelper(nums, start + 1, result);
        std::swap(nums[start], nums[i]);  // Backtrack step
    }
}

std::vector<std::vector<int>> getPermutations(std::vector<int>& nums) {
    std::vector<std::vector<int>> result;
    permuteHelper(nums, 0, result);
    return result;
}
}  // namespace SearchCombinatorial

namespace BitwiseXOR {

/**
 * @brief Pattern 18: Single Number
 *
 * @b What: A bit manipulation technique using the self-canceling properties of
 * XOR (A ^ A = 0, and A ^ 0 = A) to find non-duplicated items.
 *
 * @b Why: Evaluates uniquely occurring elements in an array in O(N) time with O(1) space,
 * bypassing the need for memory-heavy hash maps.
 *
 * @b How: Maintain a running XOR variable initialized to 0. Apply bitwise XOR with
 * each successive integer value. Duplicates cancel out, leaving the unique element.
 */
int findSingleNumber(const std::vector<int>& arr) {
    int result = 0;
    for (int val : arr) {
        result ^= val;
    }
    return result;
}

/**
 * @brief Pattern 19: Complement Base 10
 *
 * @b What: A bitwise operation used to calculate the logical binary complement (flipping bits)
 * of a base-10 number while avoiding overflow issues.
 *
 * @b Why: Essential for low-level arithmetic, binary manipulation, and hardware-adjacent logic
 * operations.
 *
 * @b How: Build a bitmask consisting of 1s matching the bit length of the target value.
 * Compute the complement by executing a bitwise XOR: `target ^ mask`.
 */
int bitwiseComplement(int num) {
    if (num == 0)
        return 1;
    int temp = num;
    int mask = 0;
    while (temp > 0) {
        mask = (mask << 1) | 1;
        temp >>= 1;
    }
    return num ^ mask;
}
}  // namespace BitwiseXOR

namespace DynamicProgramming {

/**
 * @brief Pattern 20: 0/1 Knapsack
 *
 * @b What: A dynamic programming solution to find the maximum value subset of items
 * without exceeding a weight capacity constraint.
 *
 * @b Why: Optimizes resource selection from O(2^N) recursive branches down to O(N * Capacity)
 * by resolving overlapping subproblems and storing intermediate states.
 *
 * @b How: Build a 1D or 2D state array. Iterate item-by-item, updating states in reverse
 * order: `dp[w] = max(dp[w], value[i] + dp[w - weight[i]])`.
 */
int knapsack01(const std::vector<int>& profits, const std::vector<int>& weights, int capacity) {
    if (capacity <= 0 || profits.empty() || weights.size() != profits.size())
        return 0;
    std::vector<int> dp(capacity + 1, 0);
    for (size_t i = 0; i < profits.size(); ++i) {
        for (int c = capacity; c >= weights[i]; --c) {
            dp[c] = std::max(dp[c], profits[i] + dp[c - weights[i]]);
        }
    }
    return dp[capacity];
}

/**
 * @brief Pattern 21: Fibonacci Numbers
 *
 * @b What: A dynamic programming pattern for sequence generation where each term
 * is the sum of the two preceding terms.
 *
 * @b Why: Demonstrates how memoization or bottom-up tabulation optimizes
 * calculations from exponential O(2^N) time to linear O(N) time.
 *
 * @b How: Instead of allocating a full storage array, maintain just two variables
 * representing the previous two numbers in the sequence. Compute the next term
 * iteratively, then shift the variables.
 */
int fibonacci(int n) {
    if (n <= 1)
        return n;
    int prev2 = 0;
    int prev1 = 1;
    for (int i = 2; i <= n; ++i) {
        int current = prev1 + prev2;
        prev2       = prev1;
        prev1       = current;
    }
    return prev1;
}
}  // namespace DynamicProgramming

// ============================================================================
// MAIN EXECUTION ENGINE
// ============================================================================

int main() {
    std::println(" Running Demonstrations for the 21 Algorithmic Patterns \n");

    // Pattern 1: Two Pointers
    std::vector<int> sorted_arr = {1, 2, 3, 4, 6, 8};
    bool             p1_res     = PointerTechniques::pairWithTargetSum(sorted_arr, 10);
    std::println("[Pattern 01] Two Pointers: Target 10 in sorted array? {}", p1_res);

    // Pattern 2: Fast & Slow Pointers
    PointerTechniques::ListNode n1(1), n2(2), n3(3);
    n1.next     = &n2;
    n2.next     = &n3;
    n3.next     = &n2;  // Cycle back to node 2
    bool p2_res = PointerTechniques::hasCycle(&n1);
    std::println("[Pattern 02] Fast & Slow: Cycle detected? {}", p2_res);

    // Pattern 3: Contiguous Subarrays
    std::vector<int> fixed_window_arr = {2, 1, 5, 1, 3, 2};
    int              p3_res           = SlidingWindow::maxSubarraySum(fixed_window_arr, 3);
    std::println("[Pattern 03] Contiguous Subarrays (Fixed Window size 3): Max sum: {}", p3_res);

    // Pattern 4: Variable Sized Window
    std::vector<int> dynamic_window_arr = {3, 1, 2, 1, 4, 5};
    int              p4_res = SlidingWindow::longestSubarraySumLimit(dynamic_window_arr, 8);
    std::println("[Pattern 04] Variable Sized Window (Max sum 8): Longest length: {}", p4_res);

    // Pattern 5: Two Heaps
    DataStructures::MedianFinder median_tracker;
    median_tracker.addNum(3);
    median_tracker.addNum(1);
    median_tracker.addNum(5);
    median_tracker.addNum(4);
    std::println("[Pattern 05] Two Heaps: Dynamic median: {}", median_tracker.findMedian());

    // Pattern 6: Trie
    DataStructures::Trie trie;
    trie.insert("algorithm");
    std::println("[Pattern 06] Trie: Starts with 'algo'? {}", trie.startsWith("algo"));

    // Pattern 7: Monotonic Stack
    std::vector<int> mono_input = {2, 1, 2, 4, 3};
    auto             p7_res     = DataStructures::nextGreaterElement(mono_input);
    std::print("[Pattern 07] Monotonic Stack: Next greater element output: ");
    for (int v : p7_res) std::print("{} ", v);
    std::println("");

    // Pattern 8: Merge Intervals
    std::vector<SortingMerging::Interval> int_list = {{1, 3}, {2, 6}, {8, 10}, {15, 18}};
    auto                                  p8_res   = SortingMerging::mergeIntervals(int_list);
    std::print("[Pattern 08] Merge Intervals: ");
    for (auto& iv : p8_res) std::print("[{}, {}] ", iv.start, iv.end);
    std::println("");

    // Pattern 9: Cyclic Sort
    std::vector<int> cyclic_arr = {4, 0, 3, 1};  // Note: elements 0 to 4 range
    SortingMerging::cyclicSort(cyclic_arr);
    std::print("[Pattern 09] Cyclic Sort: ");
    for (int val : cyclic_arr) std::print("{} ", val);
    std::println("");

    // Pattern 10: K-way Merge
    std::vector<std::vector<int>> k_lists = {{1, 4, 7}, {2, 5, 8}, {3, 6, 9}};
    auto                          p10_res = SortingMerging::mergeKLists(k_lists);
    std::print("[Pattern 10] K-way Merge: ");
    for (int v : p10_res) std::print("{} ", v);
    std::println("");

    // Pattern 11: Island Traversal
    std::vector<std::vector<char>> grid = {
        {'1', '1', '0', '0'}, {'1', '1', '0', '0'}, {'0', '0', '1', '1'}, {'0', '0', '0', '1'}
    };
    int p11_res = GraphTreeTraversal::numIslands(grid);
    std::println("[Pattern 11] Island: Grid contains {} island(s)", p11_res);

    // Tree creation for Patterns 12 & 13
    GraphTreeTraversal::TreeNode root(1);
    GraphTreeTraversal::TreeNode left(2);
    GraphTreeTraversal::TreeNode right(3);
    root.left  = &left;
    root.right = &right;

    // Pattern 12: Tree BFS
    std::println("[Pattern 12] Tree BFS:");
    GraphTreeTraversal::treeBFS(&root);

    // Pattern 13: Tree DFS
    std::print("[Pattern 13] Tree DFS (In-order): ");
    GraphTreeTraversal::treeDFS(&root);
    std::println("");

    // Pattern 14: Topological Sort
    std::vector<std::pair<int, int>> dependencies = {{1, 0}, {2, 0}, {3, 1}, {3, 2}};
    auto                             p14_res = GraphTreeTraversal::topologicalSort(4, dependencies);
    std::print("[Pattern 14] Topological Sort: ");
    for (int node : p14_res) std::print("{} ", node);
    std::println("");

    // Pattern 15: Subsets
    std::vector<int> base_set = {1, 2};
    auto             p15_res  = SearchCombinatorial::findSubsets(base_set);
    std::print("[Pattern 15] Subsets: Generated power set: ");
    for (const auto& subset : p15_res) {
        std::print("[");
        for (int v : subset) std::print("{} ", v);
        std::print("] ");
    }
    std::println("");

    // Pattern 16: Modified Binary Search
    std::vector<int> rotated_array = {4, 5, 6, 7, 0, 1, 2};
    int              p16_res       = SearchCombinatorial::searchRotated(rotated_array, 0);
    std::println("[Pattern 16] Modified Binary Search: Found target index at: {}", p16_res);

    // Pattern 17: Backtracking
    std::vector<int> tracking_numbers = {1, 2, 3};
    auto             p17_res          = SearchCombinatorial::getPermutations(tracking_numbers);
    std::print("[Pattern 17] Backtracking: Permutations count generated: {}", p17_res.size());
    std::println("");

    // Pattern 18: Single Number
    std::vector<int> duplicates_arr = {2, 3, 5, 4, 5, 3, 2};
    int              p18_res        = BitwiseXOR::findSingleNumber(duplicates_arr);
    std::println("[Pattern 18] Single Number: Unique isolated element: {}", p18_res);

    // Pattern 19: Complement Base 10
    int p19_res = BitwiseXOR::bitwiseComplement(5);  // Binary 5 is 101, complement is 010 (2)
    std::println("[Pattern 19] Complement Base 10: Complement of 5 is: {}", p19_res);

    // Pattern 20: 0/1 Knapsack
    std::vector<int> profits = {1, 6, 10, 16};
    std::vector<int> weights = {1, 2, 3, 5};
    int              p20_res = DynamicProgramming::knapsack01(profits, weights, 7);
    std::println("[Pattern 20] 0/1 Knapsack: Max knapsack valuation: {}", p20_res);

    // Pattern 21: Fibonacci Numbers
    int p21_res = DynamicProgramming::fibonacci(8);
    std::println("[Pattern 21] Fibonacci Numbers: Term #8: {}", p21_res);

    return 0;
}
