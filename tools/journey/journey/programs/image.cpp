#include <cstdint>

struct Pixel {
    std::uint8_t red, green, blue;
};

constexpr int WIDTH{4};

// A picture of 4 x 4 pixels.
Pixel picture[16]{
    {244, 196, 48}, {244, 196, 48}, {120, 170, 220}, {120, 170, 220},
    {244, 196, 48}, {120, 170, 220}, {120, 170, 220}, {250, 250, 250},
    {120, 170, 220}, {70, 130, 80}, {120, 170, 220}, {70, 130, 80},
    {70, 130, 80}, {70, 130, 80}, {70, 130, 80}, {70, 130, 80}};

auto main() -> int {
    int row{2};
    int column{2};
    picture[row * WIDTH + column].red = 255;
    return picture[row * WIDTH + column].red;
}
