// Each call gets a stack frame of its own.
auto square(int side) -> int {
    int area{side * side};
    return area;
}

auto main() -> int {
    int garden{square(3)};
    int house{square(4)};
    return garden + house;
}
