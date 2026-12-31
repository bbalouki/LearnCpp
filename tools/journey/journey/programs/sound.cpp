#include <cstdint>

// Stereo: left, right, left, right ...
std::int16_t wave[16]{
    0, 0, 12000, 6000, 17000, 12000, 12000, 6000,
    0, 0, -12000, -6000, -17000, -12000, -12000, -6000};

auto main() -> int {
    int moment{2};
    int left{wave[moment * 2]};
    int right{wave[moment * 2 + 1]};
    return left + right;
}
