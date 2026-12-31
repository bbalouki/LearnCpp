#include <cstdint>

constexpr int PIXELS{16};

// Three frames of 4 x 4 grey pixels.
std::uint8_t film[3][PIXELS]{
    {240, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30},
    {30, 30, 30, 30, 30, 240, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30},
    {30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 240, 30, 30, 30, 30, 30}};

auto main() -> int {
    int frame{2};
    int pixel{10};
    return film[frame][pixel];
}
