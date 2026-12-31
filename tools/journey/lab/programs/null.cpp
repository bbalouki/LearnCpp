// BROKEN: there is nothing at address 0.
auto main() -> int {
    int score{5};
    int* where{&score};
    *where = 6;
    where = nullptr;
    *where = 7;
    return score;
}
