// Add the numbers from 1 to 5.
auto main() -> int {
    int sum{0};
    for (int number{1}; number <= 5; ++number) {
        sum += number;
    }
    return sum;
}
