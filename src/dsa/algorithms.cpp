/**
 * @file algorithms.cpp
 * @brief Implementing fundamental Algorithms from scratch without using STL.
 * @note Requires a C++23 compatible compiler (e.g., GCC 14+, Clang 18+) for <print>.
 */

#include <print>

// ============================================================================
// 1. SORTING ALGORITHMS
// ============================================================================

/**
 * @brief Insertion Sort - O(n^2) average/worst case.
 * Places elements incrementally in their sorted positions.
 */
void insertionSort(int arr[], int n) {
    for (int i = 1; i < n; i++) {
        int key = arr[i];
        int j   = i - 1;
        while (j >= 0 && arr[j] > key) {
            arr[j + 1] = arr[j];
            j--;
        }
        arr[j + 1] = key;
    }
}

/**
 * @brief Helper merge step for Merge Sort.
 */
void merge(int arr[], int l, int m, int r) {
    int n1 = m - l + 1;
    int n2 = r - m;

    int* L = new int[n1];
    int* R = new int[n2];

    for (int i = 0; i < n1; i++) L[i] = arr[l + i];
    for (int j = 0; j < n2; j++) R[j] = arr[m + 1 + j];

    int i = 0, j = 0, k = l;
    while (i < n1 && j < n2) {
        if (L[i] <= R[j]) {
            arr[k] = L[i];
            i++;
        } else {
            arr[k] = R[j];
            j++;
        }
        k++;
    }

    while (i < n1) {
        arr[k] = L[i];
        i++;
        k++;
    }
    while (j < n2) {
        arr[k] = R[j];
        j++;
        k++;
    }

    delete[] L;
    delete[] R;
}

/**
 * @brief Merge Sort - O(n log n) average/worst case.
 * Uses a Divide and Conquer methodology.
 */
void mergeSort(int arr[], int l, int r) {
    if (l < r) {
        int m = l + (r - l) / 2;
        mergeSort(arr, l, m);
        mergeSort(arr, m + 1, r);
        merge(arr, l, m, r);
    }
}

/**
 * @brief Helper heapify step for Heap Sort.
 */
void heapify(int arr[], int n, int i) {
    int largest = i;
    int l       = 2 * i + 1;
    int r       = 2 * i + 2;

    if (l < n && arr[l] > arr[largest])
        largest = l;
    if (r < n && arr[r] > arr[largest])
        largest = r;

    if (largest != i) {
        int temp     = arr[i];
        arr[i]       = arr[largest];
        arr[largest] = temp;
        heapify(arr, n, largest);
    }
}

/**
 * @brief Heap Sort - O(n log n) sorting using inline binary heap logic.
 */
void heapSort(int arr[], int n) {
    for (int i = n / 2 - 1; i >= 0; i--) {
        heapify(arr, n, i);
    }
    for (int i = n - 1; i > 0; i--) {
        int temp = arr[0];
        arr[0]   = arr[i];
        arr[i]   = temp;
        heapify(arr, i, 0);
    }
}

/**
 * @brief Partition helper step for Quick Sort.
 */
int partition(int arr[], int low, int high) {
    int pivot = arr[high];
    int i     = (low - 1);
    for (int j = low; j < high; j++) {
        if (arr[j] < pivot) {
            i++;
            int temp = arr[i];
            arr[i]   = arr[j];
            arr[j]   = temp;
        }
    }
    int temp   = arr[i + 1];
    arr[i + 1] = arr[high];
    arr[high]  = temp;
    return (i + 1);
}

/**
 * @brief Quick Sort - O(n log n) average sorting speed.
 * Selects pivots and recursively partitions elements.
 */
void quickSort(int arr[], int low, int high) {
    if (low < high) {
        int pi = partition(arr, low, high);
        quickSort(arr, low, pi - 1);
        quickSort(arr, pi + 1, high);
    }
}

// ============================================================================
// 2. SEARCHING ALGORITHMS
// ============================================================================

/**
 * @brief Linear Search - O(n) sequential check.
 */
int linearSearch(int arr[], int n, int x) {
    for (int i = 0; i < n; i++) {
        if (arr[i] == x)
            return i;
    }
    return -1;
}

/**
 * @brief Binary Search - O(log n) split-and-check.
 * Requires the input array to be pre-sorted.
 */
int binarySearch(int arr[], int l, int r, int x) {
    while (l <= r) {
        int m = l + (r - l) / 2;
        if (arr[m] == x)
            return m;
        if (arr[m] < x)
            l = m + 1;
        else
            r = m - 1;
    }
    return -1;
}

/**
 * @brief Rabin-Karp Multiple Pattern Matching Algorithm.
 * Compares pattern hash values of matching lengths using rolling hashes.
 * @param text Source target text.
 * @param patterns Set of uniform-length patterns to look for.
 * @param numPatterns Total number of patterns.
 * @param q Prime modulus used to avoid hash overflows.
 */
void rabinKarpMultiplePatterns(const char* text, const char* patterns[], int numPatterns, int q) {
    int M = 0;
    while (patterns[0][M] != '\0') M++;  // Assumes all patterns share matching length M

    int N = 0;
    while (text[N] != '\0') N++;

    if (N < M)
        return;

    int d = 256;  // Character set mapping base size
    int h = 1;

    for (int i = 0; i < M - 1; i++) {
        h = (h * d) % q;
    }

    int* patHash = new int[numPatterns];
    for (int p = 0; p < numPatterns; p++) {
        patHash[p] = 0;
        for (int i = 0; i < M; i++) {
            patHash[p] = (d * patHash[p] + patterns[p][i]) % q;
        }
    }

    int tHash = 0;
    for (int i = 0; i < M; i++) {
        tHash = (d * tHash + text[i]) % q;
    }

    for (int i = 0; i <= N - M; i++) {
        for (int p = 0; p < numPatterns; p++) {
            if (patHash[p] == tHash) {
                // Verify raw character equality to bypass hash collision issues
                bool match = true;
                for (int j = 0; j < M; j++) {
                    if (text[i + j] != patterns[p][j]) {
                        match = false;
                        break;
                    }
                }
                if (match) {
                    std::println("  Pattern '{}' found starting at index {}", patterns[p], i);
                }
            }
        }

        // Advance sliding window and update the rolling hash
        if (i < N - M) {
            tHash = (d * (tHash - text[i] * h) + text[i + M]) % q;
            if (tHash < 0) {
                tHash = (tHash + q);
            }
        }
    }

    delete[] patHash;
}

// ============================================================================
// 3. GRAPH TRAVERSAL ALGORITHMS
// ============================================================================

/**
 * @brief Simple custom graph with adjacency list for traversal demonstrations.
 */
class TraversableGraph {
   private:
    int numVertices;
    struct AdjNode {
        int      dest;
        AdjNode* next;
        AdjNode(int d) : dest(d), next(nullptr) {}
    };
    AdjNode** adjList;

   public:
    TraversableGraph(int vertices) : numVertices(vertices) {
        adjList = new AdjNode*[vertices];
        for (int i = 0; i < vertices; i++) adjList[i] = nullptr;
    }

    ~TraversableGraph() {
        for (int i = 0; i < numVertices; i++) {
            AdjNode* curr = adjList[i];
            while (curr) {
                AdjNode* next = curr->next;
                delete curr;
                curr = next;
            }
        }
        delete[] adjList;
    }

    void addEdge(int src, int dest) {
        AdjNode* newNode = new AdjNode(dest);
        newNode->next    = adjList[src];
        adjList[src]     = newNode;
    }

    /**
     * @brief Breadth-First Search (BFS) finding shortest path in an unweighted graph.
     */
    void BFS(int startVertex) {
        bool* visited = new bool[numVertices];
        for (int i = 0; i < numVertices; i++) visited[i] = false;

        // Custom queue array layout (avoids STL containers)
        int* queue = new int[numVertices];
        int  front = 0, rear = 0;

        visited[startVertex] = true;
        queue[rear++]        = startVertex;

        std::print("  BFS Path starting from vertex {}: ", startVertex);
        while (front < rear) {
            int currVertex = queue[front++];
            std::print("{} ", currVertex);

            AdjNode* temp = adjList[currVertex];
            while (temp) {
                int adjVertex = temp->dest;
                if (!visited[adjVertex]) {
                    visited[adjVertex] = true;
                    queue[rear++]      = adjVertex;
                }
                temp = temp->next;
            }
        }
        std::println("");
        delete[] visited;
        delete[] queue;
    }

    void DFSUtil(int vertex, bool visited[]) {
        visited[vertex] = true;
        std::print("{} ", vertex);

        AdjNode* temp = adjList[vertex];
        while (temp) {
            int adjVertex = temp->dest;
            if (!visited[adjVertex]) {
                DFSUtil(adjVertex, visited);
            }
            temp = temp->next;
        }
    }

    /**
     * @brief Depth-First Search (DFS) for connectivity checks or topological sorting.
     */
    void DFS(int startVertex) {
        bool* visited = new bool[numVertices];
        for (int i = 0; i < numVertices; i++) visited[i] = false;

        std::print("  DFS Path starting from vertex {}: ", startVertex);
        DFSUtil(startVertex, visited);
        std::println("");

        delete[] visited;
    }
};

// ============================================================================
// MAIN RUNNER
// ============================================================================
int main() {
    std::println("=== 1. SORTING ALGORITHMS ===");

    // Insertion Sort Test
    int arr1[] = {12, 11, 13, 5, 6};
    insertionSort(arr1, 5);
    std::print("  Insertion Sort: ");
    for (int x : arr1) std::print("{} ", x);
    std::println("");

    // Merge Sort Test
    int arr2[] = {38, 27, 43, 3, 9, 82, 10};
    mergeSort(arr2, 0, 6);
    std::print("  Merge Sort: ");
    for (int x : arr2) std::print("{} ", x);
    std::println("");

    // Heap Sort Test
    int arr3[] = {4, 10, 3, 5, 1};
    heapSort(arr3, 5);
    std::print("  Heap Sort: ");
    for (int x : arr3) std::print("{} ", x);
    std::println("");

    // Quick Sort Test
    int arr4[] = {10, 7, 8, 9, 1, 5};
    quickSort(arr4, 0, 5);
    std::print("  Quick Sort: ");
    for (int x : arr4) std::print("{} ", x);
    std::println("");

    std::println("\n=== 2. SEARCHING ALGORITHMS ===");

    // Linear Search
    int searchArr[] = {2, 3, 4, 10, 40};
    int indexLS     = linearSearch(searchArr, 5, 10);
    std::println("  Linear Search (Expected index 3): Result = {}", indexLS);

    // Binary Search
    int indexBS = binarySearch(searchArr, 0, 4, 10);
    std::println("  Binary Search (Expected index 3): Result = {}", indexBS);

    // Rabin-Karp Multiple Pattern Search
    const char* text       = "thequickbrownfoxjumpsoverthelazydog";
    const char* patterns[] = {"fox", "dog", "cat"};  // Searching multiple patterns
    std::println("  Rabin-Karp Multi-Pattern search on text: '{}'", text);
    rabinKarpMultiplePatterns(text, patterns, 3, 101);

    std::println("\n=== 3. TRAVERSALS (BFS & DFS) ===");

    // Traversal Graph Test
    TraversableGraph tg(6);
    tg.addEdge(0, 1);
    tg.addEdge(0, 2);
    tg.addEdge(1, 3);
    tg.addEdge(1, 4);
    tg.addEdge(2, 5);

    tg.BFS(0);
    tg.DFS(0);

    return 0;
}
