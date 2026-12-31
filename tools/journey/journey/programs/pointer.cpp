// Change a value through its address.
auto main() -> int {
    int score{7};
    int* where{&score};
    *where = *where + 2;
    return score;
}
