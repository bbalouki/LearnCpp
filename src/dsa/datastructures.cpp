/**
 * @file datastructures.cpp
 * @brief Implementing fundamental Data Structures from scratch without using STL.
 * @note Requires a C++23 compatible compiler (e.g., GCC 14+, Clang 18+) for <print>.
 */

#include <print>

// ============================================================================
// 1. LINEAR STRUCTURES
// ============================================================================

/**
 * @brief A dynamic array representing standard contiguous memory allocation.
 * Under the hood, this demonstrates how arrays grow dynamically when capacity is exceeded.
 */
template <typename T>
class DynamicArray {
   private:
    T*     data;
    size_t capacity;
    size_t m_size;

    void resize() {
        capacity *= 2;
        T* newData = new T[capacity];
        for (size_t i = 0; i < m_size; ++i) {
            newData[i] = data[i];  // Copy elements to the new contiguous memory block
        }
        delete[] data;  // Clean up old memory block
        data = newData;
    }

   public:
    DynamicArray() : capacity(4), m_size(0) { data = new T[capacity]; }

    ~DynamicArray() { delete[] data; }

    void push_back(const T& val) {
        if (m_size == capacity) {
            resize();
        }
        data[m_size++] = val;
    }

    T&       operator[](size_t idx) { return data[idx]; }
    const T& operator[](size_t idx) const { return data[idx]; }
    size_t   size() const { return m_size; }
};

/**
 * @brief Singly Linked List showing pointer-based node linking.
 */
template <typename T>
class LinkedList {
   public:
    struct Node {
        T     data;
        Node* next;
        Node(T val) : data(val), next(nullptr) {}
    };

    Node* head = nullptr;

    ~LinkedList() {
        Node* curr = head;
        while (curr) {
            Node* next = curr->next;
            delete curr;
            curr = next;
        }
    }

    void insert(T val) {
        Node* newNode = new Node(val);
        if (!head) {
            head = newNode;
            return;
        }
        Node* temp = head;
        while (temp->next) {
            temp = temp->next;
        }
        temp->next = newNode;
    }

    void display() {
        Node* temp = head;
        while (temp) {
            std::print("{} -> ", temp->data);
            temp = temp->next;
        }
        std::println("nullptr");
    }
};

/**
 * @brief Stack (LIFO) implemented using dynamic linked nodes.
 */
template <typename T>
class Stack {
   private:
    struct Node {
        T     data;
        Node* next;
        Node(T val) : data(val), next(nullptr) {}
    };
    Node* topNode = nullptr;

   public:
    ~Stack() {
        while (!isEmpty()) {
            pop();
        }
    }

    void push(T val) {
        Node* newNode = new Node(val);
        newNode->next = topNode;
        topNode       = newNode;
    }

    void pop() {
        if (isEmpty())
            return;
        Node* temp = topNode;
        topNode    = topNode->next;
        delete temp;
    }

    T top() const { return topNode->data; }

    bool isEmpty() const { return topNode == nullptr; }
};

/**
 * @brief Queue (FIFO) implemented with front and rear pointers.
 */
template <typename T>
class Queue {
   private:
    struct Node {
        T     data;
        Node* next;
        Node(T val) : data(val), next(nullptr) {}
    };
    Node* frontNode = nullptr;
    Node* rearNode  = nullptr;

   public:
    ~Queue() {
        while (!isEmpty()) {
            dequeue();
        }
    }

    void enqueue(T val) {
        Node* newNode = new Node(val);
        if (!rearNode) {
            frontNode = rearNode = newNode;
            return;
        }
        rearNode->next = newNode;
        rearNode       = newNode;
    }

    void dequeue() {
        if (isEmpty())
            return;
        Node* temp = frontNode;
        frontNode  = frontNode->next;
        if (!frontNode) {
            rearNode = nullptr;
        }
        delete temp;
    }

    T front() const { return frontNode->data; }

    bool isEmpty() const { return frontNode == nullptr; }
};

// ============================================================================
// 2. NON-LINEAR STRUCTURES
// ============================================================================

/**
 * @brief Binary Search Tree (BST) showing root-left-right structural ordering.
 */
class BST {
   private:
    struct Node {
        int   key;
        Node* left;
        Node* right;
        Node(int val) : key(val), left(nullptr), right(nullptr) {}
    };
    Node* root = nullptr;

    void destroy(Node* node) {
        if (node) {
            destroy(node->left);
            destroy(node->right);
            delete node;
        }
    }

    Node* insert(Node* node, int key) {
        if (!node)
            return new Node(key);
        if (key < node->key) {
            node->left = insert(node->left, key);
        } else if (key > node->key) {
            node->right = insert(node->right, key);
        }
        return node;
    }

    bool search(Node* node, int key) {
        if (!node)
            return false;
        if (node->key == key)
            return true;
        if (key < node->key)
            return search(node->left, key);
        return search(node->right, key);
    }

    void inorder(Node* node) {
        if (node) {
            inorder(node->left);
            std::print("{} ", node->key);
            inorder(node->right);
        }
    }

   public:
    ~BST() { destroy(root); }
    void insert(int key) { root = insert(root, key); }
    bool search(int key) { return search(root, key); }
    void printInorder() {
        inorder(root);
        std::println("");
    }
};

/**
 * @brief Balanced AVL Tree featuring self-balancing through rotations.
 */
class AVLTree {
   private:
    struct Node {
        int   key;
        int   height;
        Node* left;
        Node* right;
        Node(int val) : key(val), height(1), left(nullptr), right(nullptr) {}
    };
    Node* root = nullptr;

    int height(Node* n) { return n ? n->height : 0; }
    int max(int a, int b) { return (a > b) ? a : b; }
    int getBalance(Node* n) { return n ? height(n->left) - height(n->right) : 0; }

    Node* rightRotate(Node* y) {
        Node* x   = y->left;
        Node* T2  = x->right;
        x->right  = y;
        y->left   = T2;
        y->height = max(height(y->left), height(y->right)) + 1;
        y->height = max(height(y->left), height(y->right)) + 1;
        x->height = max(height(x->left), height(x->right)) + 1;
        return x;
    }

    Node* leftRotate(Node* x) {
        Node* y   = x->right;
        Node* T2  = y->left;
        y->left   = x;
        x->right  = T2;
        x->height = max(height(x->left), height(x->right)) + 1;
        y->height = max(height(y->left), height(y->right)) + 1;
        return y;
    }

    Node* insert(Node* node, int key) {
        if (!node)
            return new Node(key);
        if (key < node->key) {
            node->left = insert(node->left, key);
        } else if (key > node->key) {
            node->right = insert(node->right, key);
        } else {
            return node;  // Duplicate keys are ignored
        }

        node->height = 1 + max(height(node->left), height(node->right));
        int balance  = getBalance(node);

        // Left Left Case
        if (balance > 1 && key < node->left->key)
            return rightRotate(node);
        // Right Right Case
        if (balance < -1 && key > node->right->key)
            return leftRotate(node);
        // Left Right Case
        if (balance > 1 && key > node->left->key) {
            node->left = leftRotate(node->left);
            return rightRotate(node);
        }
        // Right Left Case
        if (balance < -1 && key < node->right->key) {
            node->right = rightRotate(node->right);
            return leftRotate(node);
        }
        return node;
    }

    void preOrder(Node* node) {
        if (node) {
            std::print("{} ", node->key);
            preOrder(node->left);
            preOrder(node->right);
        }
    }

    void destroy(Node* node) {
        if (node) {
            destroy(node->left);
            destroy(node->right);
            delete node;
        }
    }

   public:
    ~AVLTree() { destroy(root); }
    void insert(int key) { root = insert(root, key); }
    void printPreOrder() {
        preOrder(root);
        std::println("");
    }
};

/**
 * @brief Prefix Tree (Trie) for fast word lookups.
 */
class Trie {
   private:
    struct TrieNode {
        TrieNode* children[26];
        bool      isEndOfWord;
        TrieNode() : isEndOfWord(false) {
            for (int i = 0; i < 26; i++) children[i] = nullptr;
        }
    };
    TrieNode* root;

    void destroy(TrieNode* curr) {
        if (!curr)
            return;
        for (int i = 0; i < 26; i++) {
            destroy(curr->children[i]);
        }
        delete curr;
    }

   public:
    Trie() { root = new TrieNode(); }
    ~Trie() { destroy(root); }

    void insert(const char* key) {
        TrieNode* curr = root;
        for (int i = 0; key[i] != '\0'; i++) {
            int index = key[i] - 'a';
            if (index < 0 || index >= 26)
                continue;
            if (!curr->children[index]) {
                curr->children[index] = new TrieNode();
            }
            curr = curr->children[index];
        }
        curr->isEndOfWord = true;
    }

    bool search(const char* key) {
        TrieNode* curr = root;
        for (int i = 0; key[i] != '\0'; i++) {
            int index = key[i] - 'a';
            if (index < 0 || index >= 26)
                return false;
            if (!curr->children[index])
                return false;
            curr = curr->children[index];
        }
        return curr->isEndOfWord;
    }
};

/**
 * @brief Graph representation via Adjacency List.
 * Shows Vertices, Edges, Directed/Undirected characteristics, and Edge Weights.
 */
class Graph {
   public:
    struct Edge {
        int   dest;
        int   weight;
        Edge* next;
        Edge(int d, int w) : dest(d), weight(w), next(nullptr) {}
    };

   private:
    int    numVertices;
    Edge** adjList;

   public:
    Graph(int vertices) : numVertices(vertices) {
        adjList = new Edge*[vertices];
        for (int i = 0; i < vertices; i++) adjList[i] = nullptr;
    }

    ~Graph() {
        for (int i = 0; i < numVertices; i++) {
            Edge* curr = adjList[i];
            while (curr) {
                Edge* next = curr->next;
                delete curr;
                curr = next;
            }
        }
        delete[] adjList;
    }

    void addEdge(int src, int dest, int weight, bool directed = false) {
        Edge* newEdge = new Edge(dest, weight);
        newEdge->next = adjList[src];
        adjList[src]  = newEdge;
        if (!directed) {
            Edge* revEdge = new Edge(src, weight);
            revEdge->next = adjList[dest];
            adjList[dest] = revEdge;
        }
    }

    void display() {
        for (int i = 0; i < numVertices; i++) {
            std::print("Vertex {}: ", i);
            Edge* temp = adjList[i];
            while (temp) {
                std::print("-> (dest: {}, weight: {}) ", temp->dest, temp->weight);
                temp = temp->next;
            }
            std::println("");
        }
    }
};

// ============================================================================
// 3. SPECIALIZED STRUCTURES
// ============================================================================

/**
 * @brief Simple Hash Table implementing Key-Value pairing with collision chaining.
 */
class HashTable {
   private:
    struct HashNode {
        int       key;
        int       value;
        HashNode* next;
        HashNode(int k, int v) : key(k), value(v), next(nullptr) {}
    };

    static const int TABLE_SIZE = 10;
    HashNode**       table;

    int hashFunction(int key) { return (key % TABLE_SIZE + TABLE_SIZE) % TABLE_SIZE; }

   public:
    HashTable() {
        table = new HashNode*[TABLE_SIZE];
        for (int i = 0; i < TABLE_SIZE; i++) table[i] = nullptr;
    }

    ~HashTable() {
        for (int i = 0; i < TABLE_SIZE; i++) {
            HashNode* curr = table[i];
            while (curr) {
                HashNode* next = curr->next;
                delete curr;
                curr = next;
            }
        }
        delete[] table;
    }

    void put(int key, int value) {
        int       index = hashFunction(key);
        HashNode* prev  = nullptr;
        HashNode* curr  = table[index];
        while (curr && curr->key != key) {
            prev = curr;
            curr = curr->next;
        }
        if (!curr) {
            curr = new HashNode(key, value);
            if (!prev) {
                table[index] = curr;
            } else {
                prev->next = curr;
            }
        } else {
            curr->value = value;  // Update key if it already exists
        }
    }

    bool get(int key, int& value) {
        int       index = hashFunction(key);
        HashNode* curr  = table[index];
        while (curr) {
            if (curr->key == key) {
                value = curr->value;
                return true;
            }
            curr = curr->next;
        }
        return false;
    }
};

/**
 * @brief Binary Max-Heap for tracking priorities using dynamic continuous memory.
 */
class MaxHeap {
   private:
    int* arr;
    int  capacity;
    int  size;

    void heapifyUp(int index) {
        while (index > 0) {
            int parent = (index - 1) / 2;
            if (arr[index] > arr[parent]) {
                // Swap values to balance priority
                int temp    = arr[index];
                arr[index]  = arr[parent];
                arr[parent] = temp;
                index       = parent;
            } else {
                break;
            }
        }
    }

    void heapifyDown(int index) {
        int maxIdx = index;
        int left   = 2 * index + 1;
        int right  = 2 * index + 2;

        if (left < size && arr[left] > arr[maxIdx])
            maxIdx = left;
        if (right < size && arr[right] > arr[maxIdx])
            maxIdx = right;

        if (index != maxIdx) {
            int temp    = arr[index];
            arr[index]  = arr[maxIdx];
            arr[maxIdx] = temp;
            heapifyDown(maxIdx);
        }
    }

   public:
    MaxHeap(int cap) : capacity(cap), size(0) { arr = new int[cap]; }

    ~MaxHeap() { delete[] arr; }

    void insert(int val) {
        if (size == capacity)
            return;
        arr[size] = val;
        heapifyUp(size);
        size++;
    }

    int extractMax() {
        if (size <= 0)
            return -1;
        int rootVal = arr[0];
        arr[0]      = arr[size - 1];
        size--;
        heapifyDown(0);
        return rootVal;
    }

    bool isEmpty() { return size == 0; }
};

// ============================================================================
// MAIN RUNNER
// ============================================================================
int main() {
    std::println("=== 1. LINEAR STRUCTURES ===");

    // Dynamic Array
    DynamicArray<int> arr;
    arr.push_back(10);
    arr.push_back(20);
    arr.push_back(30);
    std::print("Dynamic Array values: ");
    for (size_t i = 0; i < arr.size(); i++) {
        std::print("{} ", arr[i]);
    }
    std::println("");

    // Linked List
    LinkedList<int> list;
    list.insert(5);
    list.insert(15);
    list.insert(25);
    std::print("Linked List: ");
    list.display();

    // Stack (LIFO)
    Stack<int> stack;
    stack.push(1);
    stack.push(2);
    stack.push(3);
    std::println("Stack top (expected 3): {}", stack.top());
    stack.pop();
    std::println("Stack top after pop (expected 2): {}", stack.top());

    // Queue (FIFO)
    Queue<int> queue;
    queue.enqueue(100);
    queue.enqueue(200);
    std::println("Queue front (expected 100): {}", queue.front());
    queue.dequeue();
    std::println("Queue front after dequeue (expected 200): {}", queue.front());

    std::println("\n=== 2. NON-LINEAR STRUCTURES ===");

    // BST
    BST bst;
    bst.insert(50);
    bst.insert(30);
    bst.insert(70);
    std::print("BST Inorder: ");
    bst.printInorder();

    // AVL Tree
    AVLTree avl;
    avl.insert(30);
    avl.insert(20);
    avl.insert(10);  // Causes balance violation (Right Rotation)
    std::print("AVL Preorder after automatic balancing: ");
    avl.printPreOrder();

    // Trie
    Trie trie;
    trie.insert("dsa");
    trie.insert("mastery");
    std::println("Trie contains 'dsa'?: {}", trie.search("dsa") ? "Yes" : "No");
    std::println("Trie contains 'algorithm'?: {}", trie.search("algorithm") ? "Yes" : "No");

    // Adjacency List Graph
    Graph g(4);
    g.addEdge(0, 1, 4, false);  // Undirected Weighted Edge
    g.addEdge(1, 2, 8, false);
    g.addEdge(2, 3, 3, true);  // Directed Weighted Edge
    std::println("Adjacency List Graph Representation:");
    g.display();

    std::println("\n=== 3. SPECIALIZED STRUCTURES ===");

    // Hash Table
    HashTable ht;
    ht.put(42, 9999);
    int valueFound = 0;
    if (ht.get(42, valueFound)) {
        std::println("Hash Table lookup for key 42: {}", valueFound);
    }

    // Max Heap
    MaxHeap heap(10);
    heap.insert(10);
    heap.insert(30);
    heap.insert(20);
    std::println("Heap max extracted (expected 30): {}", heap.extractMax());
    std::println("Heap next max extracted (expected 20): {}", heap.extractMax());

    return 0;
}
