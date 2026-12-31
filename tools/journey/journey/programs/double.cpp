// Is 0.1 + 0.2 really 0.3?
auto main() -> int {
    double first{0.1};
    double total{first + 0.2};
    return total == 0.3;
}
