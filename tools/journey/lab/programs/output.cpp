#include <cstdio>

// Print a small triangle.
auto main() -> int {
    for (int row{1}; row <= 3; ++row) {
        for (int star{0}; star < row; ++star) {
            std::putchar('*');
        }
        std::putchar('\n');
    }
    return 0;
}
