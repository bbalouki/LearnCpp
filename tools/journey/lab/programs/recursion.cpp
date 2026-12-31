// 4! = 4 x 3 x 2 x 1, worked out by a function that calls itself.
auto factorial(int number) -> int {
    if (number <= 1) {
        return 1;
    }
    int rest{factorial(number - 1)};
    return number * rest;
}

auto main() -> int {
    int answer{factorial(4)};
    return answer;
}
